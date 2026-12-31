// Wildlife. Counts are the park's own: 694 rhinos (2021 census) and 128 tigers (2022 census), each with a home where the real habitat suits it.
// An animal exists in memory as two numbers until you come near. Behaviour follows the clock: rhinos graze at dawn and dusk and wallow at noon, tigers hunt in low light, deer graze in herds and give the alarm.

import { makeAnimal } from "./makeAnimal.js";
import { gaitOf, poseAnimal } from "./animalPoses.js";
import { BEAST } from "./speciesData.js";
import { audio } from "../audio/audio.js";
import { makeVehicle } from "../vehicles/makeVehicle.js";
import { TAU, angDiff, clamp, hyp, lerp, rngOf } from "../world/world.js";

export const R = Math.random,
  approach = (a, b, d) => (a < b ? Math.min(a + d, b) : Math.max(a - d, b));

const TOWN = [
  ["cow", -440, -905],
  ["cow", 380, 760],
  ["cow", 40, -650],
  ["cow", 830, 1900],
  ["cow", -200, -430],
  ["cow", 960, 640],
  ["dog", -470, -950],
  ["dog", 445, 850],
  ["dog", 0, -700],
  ["dog", 860, 1940],
  ["dog", -130, -1010],
  ["elephant", -290, -1335],
  ["rhino", -1800, -230],
  ["rhino", 900, -1990],
  ["tiger", -1720, -560],
  ["tiger", -1600, -640],
  ["tiger", 1120, -2230],
  ["deer", -1760, -600],
  ["deer", -1752, -606],
  ["deer", -1650, -570],
  ["deer", 960, -2130],
  ["croc", -900, -790],
  ["croc", -1300, -600],
  // the government elephant breeding centre and stables at Sauraha
  ["elephant", 3400, 11800],
  ["elephant", 3424, 11812],
  ["elephant", 3392, 11842],
  ["elephant", 3436, 11786],
  ["elephant", 6440, 12240],
  ["elephant", 6466, 12262],
  ["elephant", -9760, 15110],
  // gharial breeding farm, Kasara
  ["gharial", -8962, 14751],
  ["gharial", -8954, 14756],
  ["gharial", -8966, 14744],
];

export const Fauna = {
  faunaInit() {
    // homes in compact arrays
    const F = this.w.W.fauna,
      L = [];
    for (const [k, name] of [
      ["rhino", "rhino"],
      ["tiger", "tiger"],
      ["elephant", "wildeleph"],
      ["gaur", "gaur"],
      ["bear", "bear"],
      ["gharial", "gharial"],
      ["mugger", "croc"],
      ["leopard", "leopard"],
    ]) {
      const a = F[k];
      for (let i = 0; i < a.length; i += 2) L.push([name, a[i], -a[i + 1]]);
    }
    this.homes = [...TOWN, ...L];
    const gx = (this.hgrid = new Map());
    this.homes.forEach((h, i) => {
      const k = Math.floor(h[1] / 512) + "," + Math.floor(h[2] / 512);
      (gx.get(k) || gx.set(k, []).get(k)).push(i);
    });
    this.live = new Map();
    this.gone = new Map();
    this.herdOn = new Map();
  },
  *warm() {
    for (const k of ["hatch", "sedan", "suv", "ev", "police", "micro"]) {
      makeVehicle(k, 3);
      yield;
    }
    for (const k of [
      "tiger",
      "rhino",
      "deer",
      "elephant",
      "cow",
      "dog",
      "langur",
      "croc",
      "boar",
      "gharial",
      "bear",
      "leopard",
      "gaur",
    ]) {
      makeAnimal(k);
      yield;
    }
  },
  addAnimal(k, x, z, o = {}) {
    const s = BEAST[k],
      m = makeAnimal(s.model || k),
      { w } = this;
    if (s.wild && !o.fix)
      for (let i = 0; i < 40; i++) {
        const a = R() * TAU,
          d = i * 5 * R(),
          nx = x + Math.cos(a) * d,
          nz = z + Math.sin(a) * d;
        if (w.isWild(nx, nz) && !w.buildingAt(nx, nz) && w.height(nx, nz) > w.waterLevel(nx, nz) + 0.2) {
          x = nx;
          z = nz;
          break;
        }
      }
    const a = {
      k,
      s,
      m,
      x,
      z,
      hx: x,
      hz: z,
      y: w.height(x, z),
      vy: 0,
      v: 0,
      yaw: R() * TAU,
      hp: s.hp,
      t: R() * 9,
      ph: R(),
      gr: 1,
      kx: 0,
      kz: 0,
      mad: 0,
      daze: 0,
      calm: 0,
      temper: 0,
      size: (s.sz || 1) * (k === "deer" ? 0.8 + R() * 0.25 : 0.92 + R() * 0.16),
    };
    if (k !== "elephant" && (s.seat || s.sz)) m.scale.setScalar(a.size);
    w.push(a, s.r, a.y);
    m.visible = false;
    this.scene.add(m);
    this.animals.push(a);
    return a;
  },
  dropAnimal(a) {
    this.scene.remove(a.m);
    a.m.userData.mesh.skeleton.dispose();
    const i = this.animals.indexOf(a);
    if (i >= 0) this.animals.splice(i, 1);
    if (a.id !== undefined) this.live.delete(a.id);
    if (a.herd) {
      a.herd.n--;
      if (!a.herd.n) this.herdOn.delete(a.herd.k);
    }
  },
  faunaStream() {
    // a few times a second: wake what is near, forget what is far
    const p = this.p,
      { w } = this,
      cap = this.view.q.animals || 34;
    for (const a of [...this.animals])
      if ((a.id !== undefined || a.herd) && !a.quest && a !== p.mount && !a.ridden && this.dist(a) > 330)
        this.dropAnimal(a);
    if (this.animals.length >= cap || !w.ready(p.x, p.z)) return;
    const c = Math.floor(p.x / 512),
      d = Math.floor(p.z / 512);
    let made = 0;
    for (let i = c - 1; i <= c + 1; i++)
      for (let j = d - 1; j <= d + 1; j++)
        for (const id of this.hgrid.get(i + "," + j) || []) {
          if (made > 1 || this.live.has(id) || this.gone.get(id) > this.t) continue;
          const h = this.homes[id],
            D = hyp(h[1] - p.x, h[2] - p.z);
          if (D > 260 || (D < 45 && this.t > 3 && !BEAST[h[0]].tame && h[0] !== "gharial")) continue;
          const a = this.addAnimal(h[0], h[1], h[2], { fix: id < TOWN.length ? 0 : 1 });
          a.id = id;
          a.hx = h[1];
          a.hz = h[2];
          if (["rhino", "gaur", "wildeleph"].includes(h[0]) && w.cls(a.x, a.z) === 3) this.toLawn(a);
          this.live.set(id, a);
          made++;
          if (h[0] === "rhino" && id % 5 === 0) {
            const q = this.addAnimal("rhino", h[1] + 3, h[2] + 2, { fix: 1 });
            q.m.scale.setScalar(0.45);
            q.size = 0.45;
            q.calf = a;
            q.hx = h[1];
            q.hz = h[2];
            q.herd = { k: "calf" + id, n: 1 };
          }
        }
    // herds are worked out from the ground itself, so the same place always holds the same herd
    const a0 = Math.floor(p.x / 256),
      b0 = Math.floor(p.z / 256);
    for (let i = a0 - 1; i <= a0 + 1; i++)
      for (let j = b0 - 1; j <= b0 + 1; j++) {
        if (made > 1 || this.animals.length >= cap) return;
        const k = i + "h" + j;
        if (this.herdOn.has(k) || this.gone.get(k) > this.t) continue;
        const r = rngOf(i * 7919 + j * 104729),
          x = (i + r()) * 256,
          z = (j + r()) * 256,
          D = hyp(x - p.x, z - p.z);
        if (D > 240 || (D < 55 && this.t > 3)) continue;
        const cl = w.cls(x, z),
          park = w.inPark(x, z),
          q = r();
        let K = null,
          n = 1;
        const wet_ = [
          [60, 0],
          [-60, 0],
          [0, 60],
          [0, -60],
        ].some(([a, b]) => w.isRiver(x + a, z + b));
        if (park && wet_ && q < 0.3) {
          K = "otter";
          n = (3 + r() * 3) | 0;
        } else if (park && (cl === 3 || cl === 2 || cl === 8)) {
          if (q < 0.36) {
            K = "deer";
            n = (4 + r() * 7) | 0;
          } else if (q < 0.5 && cl === 3) {
            K = "hogdeer";
            n = (1 + r() * 3) | 0;
          } else if (q < 0.59) {
            K = "boar";
            n = (2 + r() * 4) | 0;
          } else if (q < 0.66) {
            K = "sambar";
            n = (1 + r() * 3) | 0;
          } else if (q < 0.74) {
            K = "peafowl";
            n = (1 + r() * 3) | 0;
          } else if (q < 0.79) K = "jackal";
          else if (q < 0.88 && cl === 2) {
            K = "macaque";
            n = (5 + r() * 6) | 0;
          }
        } else if (park && cl === 1) {
          if (q < 0.15) {
            K = "deer";
            n = (3 + r() * 5) | 0;
          } else if (q < 0.29) {
            K = "langur";
            n = (4 + r() * 6) | 0;
          } else if (q < 0.35) ((K = "boar"), (n = 3));
          else if (q < 0.45) {
            K = "sambar";
            n = (1 + r() * 3) | 0;
          } else if (q < 0.53) K = "muntjac";
          else if (q < 0.6) {
            K = "peafowl";
            n = 2;
          } else if (q < 0.67) {
            K = "macaque";
            n = (5 + r() * 5) | 0;
          }
        } else if (!park && (cl === 5 || cl === 4) && Math.abs(x) + Math.abs(z) > 3000) {
          if (q < 0.24) {
            K = "cow";
            n = (1 + r() * 3) | 0;
          } else if (q < 0.36) {
            K = "buffalo";
            n = (1 + r() * 2) | 0;
          } else if (q < 0.5) {
            K = "dog";
            n = (1 + r() * 2) | 0;
          }
        } else if (!park && cl === 1 && q < 0.12) {
          K = "langur";
          n = 5;
        }
        if (!K) {
          this.gone.set(k, 1e9);
          continue;
        }
        if (w.zone(x, z) !== "chitwan" || w.isRiver(x, z)) continue;
        const H = { k, n: 0, x, z, yaw: r() * TAU };
        this.herdOn.set(k, H);
        for (let e = 0; e < n; e++) {
          const a = this.addAnimal(K, x + (r() - 0.5) * 14, z + (r() - 0.5) * 14, { fix: 1 });
          a.herd = H;
          a.hx = x;
          a.hz = z;
          H.n++;
          if (w.cls(a.x, a.z) === 3 && K !== "langur" && K !== "otter") {
            if (e) {
              a.x = H.lx + (r() - 0.5) * 13;
              a.z = H.lz + (r() - 0.5) * 13;
            } else {
              this.toLawn(a);
              H.lx = a.x;
              H.lz = a.z;
            }
            a.hx = H.lx;
            a.hz = H.lz;
            a.y = w.height(a.x, a.z);
          }
        }
        made += 2;
      }
  },
  toLawn(a) {
    const { w } = this;
    for (let r = 0; r < 150; r += 9)
      for (let i = 0; i < 12; i++) {
        const X = a.x + Math.cos(i * 0.524 + r) * r,
          Z = a.z + Math.sin(i * 0.524 + r) * r;
        if (w.lawn(X, Z) && w.waterLevel(X, Z) < w.height(X, Z)) {
          a.x = a.hx = X;
          a.z = a.hz = Z;
          a.y = w.height(X, Z);
          return;
        }
      }
  },
  moveBeast(a, v, dt, player) {
    const { w } = this,
      s = a.s;
    if (a.carry) {
      const p = this.p;
      a.x = p.x + Math.sin(p.yaw) * 0.3;
      a.z = p.z + Math.cos(p.yaw) * 0.3;
      a.y = p.y + 0.85;
      a.yaw = p.yaw + 1.5;
      this.poseBeast(a, 0, dt);
      return;
    }
    if (a.float) {
      const c = w.canalAt(a.x, a.z);
      a.y = w.waterLevel(a.x, a.z) - 0.3 + Math.sin(this.t * 4) * 0.04;
      if (c) {
        const l = hyp(c.dx, c.dz) || 1;
        a.x += (c.dx / l) * 0.35 * dt;
        a.z += (c.dz / l) * 0.35 * dt;
      }
      this.poseBeast(a, 2, dt);
      return;
    }
    a.kx *= 1 - 3 * dt;
    a.kz *= 1 - 3 * dt;
    const wl = w.waterLevel(a.x, a.z),
      g0 = w.surface(a.x, a.z, a.y),
      deep = wl - g0,
      wade = clamp(deep / (s.seat || 0.6), 0, 1);
    v *= 1 - wade * 0.55;
    const nx = a.x + (Math.sin(a.yaw) * v + a.kx) * dt,
      nz = a.z + (Math.cos(a.yaw) * v + a.kz) * dt;
    if (player) this.moveInside(a, nx, nz, true);
    else if (w.zone(nx, nz) === "chitwan") {
      a.x = nx;
      a.z = nz;
    } else a.yaw += Math.PI;
    const bx = a.x,
      bz = a.z;
    w.push(a, s.r * 0.8, a.y + 0.4);
    w.pushPosts(a, s.r * 0.6);
    if (!player && Math.abs(a.x - bx) + Math.abs(a.z - bz) > 0.002 && v > 0.3) a.block = 0.8;
    const g = Math.max(w.surface(a.x, a.z, a.y), wl - (s.seat ? s.seat * 0.75 : 0.25));
    if (a.y > g + 0.06 || a.vy > 0) {
      a.vy -= 9.81 * 1.3 * dt;
      a.y += a.vy * dt;
      a.gr = 0;
      if (a.y <= g) {
        a.y = g;
        if (a.vy < -4 && s.mass > 1) this.shake = Math.max(this.shake, clamp(-a.vy * 0.02 * this.vol(a), 0, 0.25));
        a.vy = 0;
        a.gr = 1;
      }
    } else {
      a.y = Math.abs(g - a.y) > 0.6 ? g : lerp(a.y, g, 1 - Math.exp(-dt * 18));
      a.gr = 1;
    }
    if (deep > 0.15 && v > 0.6 && R() < dt * v * 2.4 && this.dist(a) < 70)
      this.puff(a.x, wl + 0.05, a.z, [0.86, 0.92, 0.95], 3, { v: 1.2 + v * 0.2, s: 0.16, L: 0.5, g: 5 });
    if (s.mass > 0.9 && v > 4 && a.gr && deep < 0 && R() < dt * 9 && this.dist(a) < 80)
      this.puff(
        a.x - Math.sin(a.yaw) * s.len * 0.5,
        a.y + 0.15,
        a.z - Math.cos(a.yaw) * s.len * 0.5,
        [0.66, 0.58, 0.44],
        1,
        { v: 1, s: 0.55, L: 1.1, g: -0.2, a: 0.35, gr: 2 },
      );
    this.poseBeast(a, v, dt);
  },
  poseBeast(a, v, dt) {
    // the stride drives the legs, so distance travelled and footfalls always agree
    const w = this.w,
      s = a.s,
      D = this.dist(a),
      I = a.m.userData.info,
      sz = a.m.scale.x;
    a.t += dt;
    a.atk = Math.max(0, (a.atk || 0) - dt);
    a.pv = lerp(a.pv || 0, v, 1 - Math.exp(-dt * 10));
    if (a.pv < 0.05) a.pv = v;
    const g = gaitOf(a.pv / Math.sqrt(sz), I.H, I.el),
      lp = a.ph;
    a.ph += (a.pv * dt) / (g.l * sz);
    if (
      s.mass > 0.9 &&
      D < 28 &&
      a.pv > 0.4 &&
      a.gr &&
      Math.floor(a.ph * (g.g === 2 ? 2 : 4)) !== Math.floor(lp * (g.g === 2 ? 2 : 4))
    )
      audio.play("thud", clamp(s.mass * 0.08 + a.pv * 0.025, 0, 0.5) * (1 - D / 28));
    const dy = angDiff(a.ly ?? a.yaw, a.yaw);
    a.ly = a.yaw;
    a.turn = lerp(a.turn || 0, dt ? dy / dt : 0, 1 - Math.exp(-dt * 7));
    a.bank = lerp(a.bank || 0, clamp(((-a.turn * a.pv) / 9.81) * 0.6, -0.38, 0.38), 1 - Math.exp(-dt * 8));
    if ((D > 75 && (this.tick + (a.id || 0)) % 2) || (D > 140 && (this.tick + (a.id || 0)) % 4)) {
      a.m.position.set(a.x, a.y, a.z);
      a.m.rotation.set(a.pt || 0, a.yaw, a.bank, "YXZ");
      return;
    } // far animals are posed less often
    const h = s.len * 0.6,
      S = Math.sin(a.yaw),
      C = Math.cos(a.yaw),
      pt = Math.atan2(w.height(a.x - S * h, a.z - C * h) - w.height(a.x + S * h, a.z + C * h), 2 * h);
    a.pt = lerp(a.pt || 0, a.gr ? clamp(pt, -0.5, 0.5) : clamp(-a.vy * 0.05, -0.4, 0.4), 0.2);
    a.m.position.set(a.x, a.y, a.z);
    a.m.rotation.set(a.pt, a.yaw, a.bank, "YXZ");
    poseAnimal(
      a.m,
      a.dead ? "down" : a.daze > 0 || a.rest ? "sleep" : a.atk > 0 ? "attack" : a.pv > 0.06 ? "walk" : "idle",
      a.ph,
      a.pv / Math.sqrt(sz),
      { t: a.t, eat: a.eat || 0, stalk: a.stalk ? 1 : 0, air: !a.gr && Math.abs(a.vy) > 1.5, look: a.gaze || 0 },
    );
  },
  steer(a, ty, dt, v) {
    // a heavy animal at speed cannot turn sharply: sideways force is limited by grip
    const m = a.s.mass + 0.1,
      lim = Math.min(1.7 / m ** 0.6, (m > 1 ? 5.2 : 8.5) / Math.max(v, 0.8)),
      w = clamp(angDiff(a.yaw, ty) * 4.5, -lim, lim);
    a.w = (a.w || 0) + (w - (a.w || 0)) * (1 - Math.exp((-dt * 4.2) / Math.sqrt(m + 0.15)));
    a.yaw += a.w * dt;
  }, // turning has inertia too: an elephant needs seconds, a deer a blink
  stepAnimals(dt) {
    const p = this.p,
      { w } = this,
      h = this.time,
      dim = h < 7 || h > 17,
      noon = h > 10.5 && h < 15.5,
      asleep = h > 21.5 || h < 4.5;
    if (!(this.tick % 12)) this.faunaStream();
    {
      const U = this.view.nature.under.uniforms.uAn.value;
      if (this.tick % 6 === 0)
        this.bigs = this.animals
          .filter((a) => a.on && a.s.r > 0.5 && a !== p.mount)
          .sort((a, b) => this.dist(a) - this.dist(b))
          .slice(0, 6);
      for (let i = 0; i < 6; i++) {
        const a = this.bigs?.[i];
        a ? U[i].set(a.x, a.z, a.s.r * 1.5 + a.s.len * 0.55) : U[i].set(1e7, 0, 1);
      }
    }
    this.alarmT = Math.max(0, (this.alarmT || 0) - dt);
    for (const a of [...this.animals]) {
      const d = this.dist(a);
      a.on = d < 300;
      a.m.visible = a.on;
      a.hitT = Math.max(0, (a.hitT || 0) - dt);
      if (!a.on) {
        if (d > 400 && !a.ridden && !a.quest && !a.dead) {
          a.x = a.hx;
          a.z = a.hz;
          a.y = w.height(a.x, a.z);
          a.mad = 0;
        }
        continue;
      }
      if (a.ridden) continue;
      if (a.dead) {
        this.poseBeast(a, 0, dt);
        a.ttl = (a.ttl ?? 14) - dt;
        if (a.ttl < -60 && d > 60 && (a.id !== undefined || a.herd)) {
          if (a.id !== undefined) this.gone.set(a.id, this.t + 1800);
          this.dropAnimal(a);
        }
        continue;
      }
      const s = a.s;
      a.daze -= dt;
      a.mad -= dt;
      a.calm -= dt;
      a.fear = (a.fear || 0) - dt;
      a.cd = (a.cd || 0) - dt;
      a.block = (a.block || 0) - dt;
      if (a.daze > 0) {
        this.moveBeast(a, 0, dt);
        continue;
      }
      if (s.water) {
        this.crocStep(a, d, dt);
        continue;
      }
      let v = 0,
        ty = null;
      a.eat = approach(a.eat || 0, 0, dt * 1.6);
      a.stalk = 0;
      const rested = a.rest;
      a.rest = 0;
      const veh = p.mode === "veh",
        inV = veh && !p.veh.s.two,
        prey = p.mode !== "dead" && !(p.mount && p.mount.k === a.k),
        quiet = p.sp < 2.2 ? 0.62 : p.sp > 5 ? 1.25 : 1,
        hide = p.y < 1e3 && w.cls(p.x, p.z) === 3 && !veh ? 0.72 : 1;
      const reach0 =
        s.aggro * quiet * hide * (a.k === "tiger" && dim ? 1.3 : 1) * (rested ? 0.6 : 1) * (a.alert > 0 ? 2.4 : 1);
      a.alert = (a.alert || 0) - dt;
      if (
        s.aggro &&
        prey &&
        !a.calf &&
        !(a.calm > 0) &&
        a.mad <= 0 &&
        d < reach0 &&
        (!inV || (s.mass > 0.9 && d < 13))
      ) {
        a.mad = s.mass > 0.9 ? 9 : 12;
        a.alert = 40;
        a.warn = s.mass > 0.9 ? 1.4 : 0.9;
        audio.play(s.snd || (a.k === "wildeleph" ? "elephant" : a.k), this.vol(a) + 0.3);
        if (this.t - (this.wt || -9) > 8) {
          this.wt = this.t;
          this.ui.toast(
            {
              tiger: "Tiger! Fight, dart it, or get to a vehicle.",
              rhino: "Rhino charging! It turns badly: dodge sideways or get behind a tree.",
              wildeleph: "A wild bull elephant is charging. Run, do not stop.",
              bear: "Sloth bear! You startled it. Back off fast.",
              leopard: "Leopard!",
              gaur: "The gaur is lowering its horns.",
              boar: "Wild boar charging!",
            }[a.k] || "Careful!",
          );
        }
      }
      if (a.warn > 0) {
        a.warn -= dt;
        ty = Math.atan2(p.x - a.x, p.z - a.z);
        if (s.mass > 0.9 && a.warn < 0.9) a.eat = 0.25;
        if (a.k === "bear") a.atk = 0.1;
      } else if (a.mad > 0 && prey) {
        ty = Math.atan2(p.x - a.x, p.z - a.z);
        v = s.run * (a.k === "tiger" || a.k === "leopard" ? 0.74 : 0.88);
        if (d > (s.mass > 0.9 ? 62 : 90)) {
          a.mad = 0;
          a.calm = s.mass > 0.9 ? 6 : 14;
        }
        const reach = s.r + 0.95 + (veh ? p.veh.s.r : 0);
        if (d < reach && Math.abs(a.y - p.y) < 2.4 && a.cd <= 0) {
          a.cd = s.mass > 0.9 ? 1.9 : 1.25;
          a.atk = 0.5;
          audio.play(s.snd || (a.k === "wildeleph" ? "elephant" : a.k), 1);
          p.lastHit = this.t;
          if (veh) {
            this.maul(a, p.veh);
            if (p.veh?.s.two) {
              this.exit(true);
              this.hurtPlayer(s.dmg * 0.6, a.x, a.z, 7);
            }
          } else if (p.mount) {
            this.hurt(p.mount, s.dmg, a.x, a.z, "beast");
            p.mount.temper += 22;
            this.hurtPlayer(s.dmg * 0.25, a.x, a.z);
            if (p.mount.dead) this.dismount(true);
          } else this.hurtPlayer(s.dmg, a.x, a.z, s.mass > 0.9 ? 13 : 6);
          if (s.mass > 0.9 && a.hits++ > 1) {
            a.mad = 0;
            a.calm = 5;
            a.hits = 0;
          }
        }
        if (a.cd > 0.7 && s.mass < 0.9) v *= 0.15;
        if (s.mass > 0.9 && a.cd > 0.3) {
          ty = a.yaw;
        } else v *= clamp(1.2 - Math.abs(angDiff(a.yaw, ty)) * 0.62, 0.24, 1);
        /* it brakes to come round, then charges again */ a.hits ??= 0;
        if (s.mass > 0.9)
          for (const o of this.vehicles)
            if (!(o.hitT > 0) && o !== p.veh && hyp(o.x - a.x, o.z - a.z) < s.r + o.s.r + 0.6) this.maul(a, o);
      } else if (a.fear > 0 || (s.flee && d < s.flee * quiet && !(p.mount && p.mount.k === a.k))) {
        if (a.fear <= 0) {
          a.fear = 4 + R() * 2;
          if (!this.alarmT) {
            this.alarmT = 1.6;
            audio.play(s.snd || a.k, this.vol(a));
          }
          if (a.herd)
            for (const o of this.animals) if (o.herd === a.herd) o.fear = Math.max(o.fear || 0, 3.4 + R() * 2.4);
        }
        const thr = a.from && a.from.on ? a.from : p;
        ty = Math.atan2(a.x - thr.x, a.z - thr.z) + Math.sin(a.t * 0.7 + a.size * 40) * 0.45;
        v = s.run * (0.72 + a.size * 0.16);
        if (a.fear < 0.2) a.from = null;
        if (a.gr && s.jump && v > 6 && R() < dt * 0.5) {
          a.vy = 3.4;
          a.gr = 0;
        }
      } else if (a.calf) {
        const m = a.calf,
          D = hyp(m.x - a.x, m.z - a.z);
        if (D > 3.4) {
          ty = Math.atan2(m.x - a.x, m.z - a.z);
          v = Math.min(s.run * 0.7, Math.max(m.v || 0, 1.2) * (D > 7 ? 1.4 : 1));
        } else a.eat = Math.min(1, (a.eat || 0) + dt * 2.4);
      } else {
        a.wt = (a.wt || 0) - dt;
        if (a.wt <= 0) {
          const q = R(),
            far = hyp(a.x - a.hx, a.z - a.hz);
          a.wt = 4 + R() * 9;
          a.act =
            asleep && !s.eye && R() < 0.8
              ? "rest"
              : s.eye
                ? dim
                  ? q < 0.75
                    ? "go"
                    : "look"
                  : q < 0.8
                    ? "rest"
                    : "go"
                : a.k === "rhino" && noon
                  ? q < 0.45
                    ? "wallow"
                    : q < 0.75
                      ? "rest"
                      : "eat"
                  : [
                        "deer",
                        "sambar",
                        "hogdeer",
                        "muntjac",
                        "cow",
                        "buffalo",
                        "gaur",
                        "rhino",
                        "boar",
                        "wildeleph",
                        "elephant",
                        "langur",
                        "macaque",
                        "peafowl",
                      ].includes(a.k)
                    ? q < 0.55
                      ? "eat"
                      : q < 0.85
                        ? "go"
                        : "look"
                    : q < 0.55
                      ? "go"
                      : "look";
          a.wy =
            far > 60
              ? Math.atan2(a.hx - a.x, a.hz - a.z)
              : a.herd?.yaw !== undefined && R() < 0.7
                ? a.herd.yaw + (R() - 0.5)
                : R() * TAU;
          if (a.act === "wallow" && !a.pool) {
            a.pool = 0;
            for (let i = 0; i < 26; i++) {
              const A = R() * TAU,
                D = 15 + i * 6,
                X = a.x + Math.cos(A) * D,
                Z = a.z + Math.sin(A) * D;
              if (w.waterLevel(X, Z) - w.height(X, Z) > 0.3) {
                a.pool = [X, Z];
                break;
              }
            }
          }
          if (a.herd && R() < 0.15) a.herd.yaw = R() * TAU;
          a.gaze = a.act === "look" ? (R() - 0.5) * 1.3 : 0;
        }
        if (a.act === "go") {
          ty = a.wy + (a.block > 0 ? 1.3 : 0);
          v = s.walk * a.size;
        } else if (a.act === "eat") a.eat = Math.min(1, (a.eat || 0) + dt * 2.6);
        else if (a.act === "rest" && d > 9) a.rest = 1;
        else if (a.act === "wallow") {
          if (a.pool && w.waterLevel(a.x, a.z) - w.height(a.x, a.z) < 0.3) {
            ty = Math.atan2(a.pool[0] - a.x, a.pool[1] - a.z);
            v = s.walk;
          } else if (a.pool) a.rest = 1;
          else a.eat = Math.min(1, (a.eat || 0) + dt * 2);
        }
        if (R() < dt * 0.012) audio.play(s.snd || (a.k === "wildeleph" ? "elephant" : a.k), this.vol(a) * 0.7);
        if (s.eye && a.cd <= 0 && (dim || a.act !== "rest")) {
          let b = null,
            bd = a.k === "tiger" ? 60 : 40;
          for (const o of this.animals)
            if (
              ["deer", "sambar", "hogdeer", "muntjac", "boar", "langur", "macaque"].includes(o.k) &&
              !o.dead &&
              o.on
            ) {
              const D = hyp(o.x - a.x, o.z - a.z);
              if (D < bd) {
                bd = D;
                b = o;
              }
            }
          if (!b && a.k === "tiger")
            for (const o of this.peds) {
              const D = hyp(o.x - a.x, o.z - a.z);
              if (!o.dead && D < 13 && D < bd) {
                bd = D;
                b = o;
              }
            }
          if (b) {
            ty = Math.atan2(b.x - a.x, b.z - a.z);
            const seen = b.fear > 0;
            if (bd > 17 && !seen) {
              a.stalk = 1;
              v = s.walk * 0.75;
            } else {
              v = s.run * 0.86;
              if (b.s) {
                b.fear = Math.max(b.fear || 0, 3);
                b.from = a;
                if (b.herd)
                  for (const o of this.animals)
                    if (o.herd === b.herd && !(o.fear > 0)) {
                      o.fear = 3 + R() * 2;
                      o.from = a;
                    }
                if (!this.alarmT) {
                  this.alarmT = 2;
                  audio.play("deer", this.vol(b));
                }
              } else b.fear = 6;
              a.chase = (a.chase || 0) + dt;
              if (a.chase > 7) {
                a.chase = 0;
                a.cd = 22;
              }
            }
            if (bd < 1.7) {
              a.cd = b.s ? 60 : 3;
              a.atk = 0.5;
              a.chase = 0;
              this.hurt(b, b.s ? 90 : 60, a.x, a.z, "beast", 5);
              if (b.dead) {
                a.act = "eat";
                a.wt = 25;
              }
            }
          }
        }
      }
      if (ty !== null) this.steer(a, ty, dt, a.v);
      a.v = approach(a.v, v, (v > a.v ? s.acc : s.acc * 1.2) * dt);
      this.moveBeast(a, a.v, dt);
    }
  },
  /** A shot or a horn: the shy animals within r metres run from you. */
  startle(r) {
    for (const a of this.animals)
      if (a.on && !a.dead && (a.s.flee || a.k === "cow" || a.k === "buffalo") && this.dist(a) < r) {
        a.fear = Math.max(a.fear || 0, a.s.flee ? 4 : 1.6);
        a.from = null;
        a.rest = 0;
      }
  },
  crocStep(a, d, dt) {
    // basks on the bank by day, slips in when disturbed, takes swimmers
    const p = this.p,
      { w } = this,
      s = a.s,
      lv = w.waterLevel(a.x, a.z),
      wet = lv - w.height(a.x, a.z),
      in_ = wet > 0.35,
      py = p.mode === "foot" && !p.mount && w.waterLevel(p.x, p.z) - w.surface(p.x, p.z, p.y) > 0.3;
    let v = 0,
      ty = null;
    if (s.aggro && py && d < s.aggro && p.mode !== "dead") a.mad = 2;
    if ((!in_ && d < 15 + p.sp * 1.5) || a.fear > 0) a.slip = 5;
    a.slip = (a.slip || 0) - dt;
    if (a.mad > 0) {
      ty = Math.atan2(p.x - a.x, p.z - a.z);
      v = s.run;
      if (d < 1.9 && a.cd <= 0) {
        a.cd = 1.6;
        a.atk = 0.5;
        audio.play("croc", 1);
        this.hurtPlayer(s.dmg, a.x, a.z, 3);
      }
    } else if (a.slip > 0 && !in_) {
      if (!a.bank_) {
        for (let r = 4; r < 60 && !a.bank_; r += 4)
          for (let q = 0; q < 12; q++) {
            const X = a.x + Math.cos(q * 0.524) * r,
              Z = a.z + Math.sin(q * 0.524) * r;
            if (w.waterLevel(X, Z) - w.height(X, Z) > 0.8) {
              a.bank_ = [X, Z];
              break;
            }
          }
      }
      if (a.bank_) {
        ty = Math.atan2(a.bank_[0] - a.x, a.bank_[1] - a.z);
        v = 3;
      }
    } else {
      a.wt = (a.wt || 0) - dt;
      if (a.wt < 0) {
        a.wt = 6 + R() * 10;
        a.wy = hyp(a.x - a.hx, a.z - a.hz) > 40 ? Math.atan2(a.hx - a.x, a.hz - a.z) : R() * TAU;
        a.go = in_ && R() < 0.5;
      }
      if (a.go) {
        ty = a.wy;
        v = s.walk;
      }
    }
    if (ty !== null) a.yaw += clamp(angDiff(a.yaw, ty), -2 * dt, 2 * dt);
    a.v = approach(a.v, v, s.acc * dt);
    const nx = a.x + Math.sin(a.yaw) * a.v * dt,
      nz = a.z + Math.cos(a.yaw) * a.v * dt,
      nw = w.waterLevel(nx, nz) - w.height(nx, nz);
    if (a.mad > 0 && nw < 0.1) a.v *= 0.5;
    else if (in_ && nw < 0.3 && !(a.mad > 0)) {
      a.wy = a.yaw + 2;
      a.yaw += dt * 1.5;
    } else {
      a.x = nx;
      a.z = nz;
    }
    const L = w.waterLevel(a.x, a.z),
      G = w.height(a.x, a.z);
    a.y = lerp(a.y, Math.max(G, L - 0.3), 1 - Math.exp(-dt * 6));
    a.gr = 1;
    this.poseBeast(a, a.v, dt);
    if (in_ && a.v > 1.5 && R() < dt * 8)
      this.puff(a.x, L + 0.05, a.z, [0.85, 0.9, 0.92], 2, { v: 1, s: 0.15, L: 0.5, g: 4 });
  },
};
