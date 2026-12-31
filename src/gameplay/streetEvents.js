// Things that just happen while you are out: nobody tells you when.
import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { LANDMARKS } from "./missions.js";
import { P as PARK } from "./nationalPark.js";
import { landAt } from "../people/whoIsOut.js";
import { openLand } from "./player.js";
import { makePerson } from "../people/cast.js";
import { gait } from "../people/motion.js";
import { posePerson } from "../people/poses.js";
import { night, power } from "../render/sharedUniforms.js";
import { inField } from "../world/landmarkSites.js";
import { angDiff, clamp, hyp, lerp } from "../world/world.js";

const R = Math.random,
  pick = (a) => a[(R() * a.length) | 0],
  BAND = { skin: "#9c683b", top: "#b01622", stripe: "#e0b040", leg: "#f0ece0", long: 1, hat: "topi", shoe: "#1a1410" };
export class Events {
  constructor(g) {
    this.g = g;
    this.wait = 50;
    this.cur = null;
    this.last = "";
    this.cast = [];
    this.luck = 1;
    this.holy = [];
    for (const n of ["Harihar Temple", "Ganeshsthan Mandir"]) {
      const l = LANDMARKS.find((q) => q[0] === n);
      if (l) this.holy.push({ x: l[1], z: l[2], day: -1 });
    }
  }
  person(o, x, z, yaw = 0) {
    const m = makePerson(o),
      y = this.g.w.surface(x, z, 99);
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    this.g.scene.add(m);
    const q = { m, x, z, y, yaw, walk: R() * 9, v: 0, kx: 0, kz: 0 };
    this.cast.push(q);
    return q;
  }
  drop(q) {
    this.g.scene.remove(q.m);
    this.cast.splice(this.cast.indexOf(q), 1);
  }
  end(msg, pay = 0, why) {
    const c = this.cur;
    this.cur = null;
    c?.clean?.();
    if (pay) {
      this.g.pay(Math.round(pay * this.luck), why);
      this.luck = 1;
    }
    if (msg) this.g.ui.toast(msg);
    this.wait = 55 + R() * 75;
  }
  blip(dot) {
    const c = this.cur;
    const at = c?.at?.();
    if (at) dot(at[0], at[1], "#ff5bd0", 6);
    for (const h of this.holy) if (this.g.dist(h) < 230) dot(h.x, h.z, "#ff9b2f", 4.5);
  }
  prompt() {
    const h = this.near();
    return h ? "Ask the sadhu for a blessing" : this.cur?.prompt?.() || "";
  }
  use() {
    const h = this.near();
    if (h) {
      this.bless(h);
      return true;
    }
    if (this.cur?.prompt?.()) {
      this.cur.act();
      return true;
    }
    return false;
  }
  near() {
    const p = this.g.p,
      d = this.g.dayN || 0;
    return p.mode === "foot" && !p.mount
      ? this.holy.find((h) => h.q && h.day !== d && hyp(p.x - h.q.x, p.z - h.q.z) < 2.3)
      : null;
  }
  bless(h) {
    const { g } = this;
    h.day = g.dayN || 0;
    g.p.hp = g.p.stam = 100;
    this.luck = 2;
    audio.play("bell");
    g.ui.toast("The sadhu puts tika on your forehead. Full health, and your next surprise pays double.");
  }
  step(dt) {
    const { g } = this,
      p = g.p;
    if (this.lt !== undefined && g.time < this.lt - 12) g.dayN = (g.dayN || 0) + 1;
    this.lt = g.time;
    for (const h of this.holy) {
      const d = hyp(p.x - h.x, p.z - h.z);
      if (d < 130 && !h.q) {
        const o = { x: h.x + 3, z: h.z + 3 },
          r = g.w.nearestRoad(o.x, o.z, 6, 2);
        if (r) {
          o.x = r.x - r.dz * (r.r.w / 2 + 1.3);
          o.z = r.z + r.dx * (r.r.w / 2 + 1.3);
        }
        g.w.push(o, 0.5, g.w.height(o.x, o.z));
        h.q = this.person(
          {
            who: "m_sadhu",
            skin: "#8f5c33",
            top: "#e2711d",
            leg: "#e8842b",
            skirt: "#d9661a",
            hair: "#cfc7ba",
            fem: 1,
            shoe: "#8f5c33",
          },
          o.x,
          o.z,
          r ? Math.atan2(r.x - o.x, r.z - o.z) : 0,
        );
      } else if (d > 190 && h.q) {
        this.drop(h.q);
        h.q = null;
      }
      if (h.q) posePerson(h.q.m, "idle", g.t, 0);
    }
    if (this.cur) {
      this.cur.t = (this.cur.t || 0) + dt;
      this.cur.step(dt);
      return;
    }
    if (g.ms?.cur || g.stars() || p.mode === "dead" || (this.wait -= dt) > 0) return;
    this.start();
  }
  start(k) {
    const { g } = this,
      dark = night.value > 0.5,
      riding = g.p.mode === "veh" && g.p.sp > 5,
      L = k
        ? [k]
        : (riding ? ["race", "race", "wedding", "rhino"] : ["thief", "tourist", "wallet", "thief", "wedding"])
            .concat(dark ? ["blackout", "rhino"] : ["tourist"])
            .filter((q) => k || q !== this.last);
    this.last = pick(L);
    this.cur = null;
    const late = g.time > 21.5 || g.time < 6;
    if (!k && late && /wedding|tourist/.test(this.last)) return false; // they are in bed
    const c = this["ev_" + this.last]();
    if (c) this.cur = c;
    else this.wait = 8;
    return !!c;
  }
  side(min, max, kind = 4) {
    const { g } = this;
    for (let i = 0; i < 4; i++) {
      const q = g.spot(min, max, kind);
      if (!q) return null;
      const f = q.r.w / 2 + 1,
        o = { x: q.q.x - q.q.dz * f, z: q.q.z + q.q.dx * f, yaw: Math.atan2(q.q.dz, -q.q.dx) };
      if (openLand(g.w, o.x, o.z) && !g.w.canalAt(o.x, o.z, 1) && !g.inView(o) && landAt(g.w, o.x, o.z) !== "wild")
        return o;
    }
    return null;
  }
  // ---- a bag snatcher: chase him and stop him with a slap
  ev_thief() {
    const { g } = this,
      a = this.side(9, 24);
    if (!a) return;
    const b = { x: a.x - Math.cos(a.yaw) * 1.4, z: a.z + Math.sin(a.yaw) * 1.4 }; // further along the road
    if (!openLand(g.w, b.x, b.z) || g.inView(b)) return;
    const v = g.addPed(a.x, a.z, 1),
      t = g.addPed(b.x, b.z, 1);
    v.stay = 1;
    v.quest = t.quest = 1;
    t.thief = 1;
    t.fear = 99;
    t.hp = 34;
    audio.play("scream", 1);
    g.ui.toast("“Chor! Chor!” A thief just grabbed her bag. Catch him!");
    return {
      at: () => [t.x, t.z],
      clean: () => {
        v.stay = v.quest = t.quest = t.thief = 0;
      },
      step: () => {
        if (!t.dead) t.fear = Math.max(t.fear, 5);
        if (t.caught || t.dead) {
          t.caught = 0;
          t.fear = 0;
          if (!t.dead) t.sleep = 6;
          audio.play("coin");
          this.end("You got the bag back. “Dhanyabad, bhai!”", 6000, "Reward");
        } else if (g.dist(t) > 95 || this.cur.t > 60) this.end("The thief got away into the lanes.");
      },
    };
  }
  // ---- a lost tourist needs a lift: rides behind you on a bike
  ev_tourist() {
    const { g } = this,
      a = this.side(12, 34, 3);
    if (!a) return;
    const c = this.person(
        {
          who: pick(["m_tourist", "f_tourist"]),
          skin: "#e3b48f",
          hair: pick(["#b98a4a", "#6b4a2c", "#d8b26a"]),
          top: pick(["#3fa7a0", "#e8a13a", "#7a5fb0"]),
          leg: "#b8a27a",
          hat: "cap",
          shoe: "#7a5a3a",
          fem: R() < 0.5,
        },
        a.x,
        a.z,
        a.yaw,
      ),
      to = LANDMARKS.filter(
        (l) => g.dist({ x: l[1], z: l[2] }) > 500 && g.dist({ x: l[1], z: l[2] }) < 5200 && l[0] !== "Narayani Bridge",
      ),
      d = pick(to),
      D = g.w.nearestRoad(d[1], d[2], 4, 2) || { x: d[1], z: d[2] },
      C = { say: 0, on: 0 };
    g.ui.toast("A lost tourist is waving at you.");
    C.at = () => (C.on ? [D.x, D.z] : [c.x, c.z]);
    C.prompt = () => (!C.say && g.p.mode === "foot" && g.dist(c) < 2.6 ? "Talk to the tourist" : "");
    C.act = () => {
      C.say = 1;
      g.ui.toast(`“Namaste! Can you take me to ${d[0]}?” Bring any vehicle next to them.`);
    };
    C.clean = () => {
      if (this.cast.includes(c)) this.drop(c);
    };
    C.step = () => {
      if (!C.on) {
        posePerson(c.m, "idle", g.t, 0, { swing: (g.t * 0.8) % 1 });
        if (g.dist(c) > 130) return this.end();
        if (C.say && g.p.mode === "veh" && g.dist(c) < 6 && g.p.sp < 1.5) {
          C.on = 1;
          C.v = g.p.veh;
          c.m.removeFromParent();
          if (C.v.s.two) {
            C.v.m.add(c.m);
            c.m.position.set(0, 0.34, -0.52);
            c.m.rotation.set(0, 0, 0);
            posePerson(c.m, "ride", 0, 0);
          }
          g.ui.way = [D.x, D.z];
          g.ui.route = null;
          g.ui.toast(`Off to ${d[0]}. Drive gently!`);
          C.hp = C.v.hp;
          C.d = hyp(D.x - g.p.x, D.z - g.p.z);
        }
      } else {
        if (C.v.dead || C.v.sunk) return this.end("The tourist will walk from here.");
        if (g.p.veh === C.v && hyp(D.x - C.v.x, D.z - C.v.z) < 18 && g.p.sp < 2) {
          c.m.removeFromParent();
          const nice = C.v.hp > C.hp - 12;
          g.ui.way = null;
          this.end(
            nice ? "“Amazing ride! Keep the change.”" : "“That was... an experience.”",
            (nice ? 5 : 2.5) * C.d + 1500,
            "Tourist fare",
          );
        }
      }
    };
    return C;
  }
  // ---- a rider pulls up beside you on the main road
  ev_race() {
    const { g } = this,
      p = g.p,
      w = g.w;
    if (p.mode !== "veh" || p.veh.s.boat || inField(p.x, p.z) || w.inPark(p.x, p.z)) return;
    const road = w.nearestRoad(p.x, p.z, 2);
    if (!road || road.d > road.r.w / 2 + 4 || road.r.dirt) return;
    const v = p.veh,
      S = Math.sin(v.yaw),
      C_ = Math.cos(v.yaw),
      at = [2.2, -2.2]
        .map((s) => ({ x: v.x - S * 8 + C_ * s, z: v.z - C_ * 8 - S * s })) // behind you, so nobody sees the rider appear
        .find(
          (q) =>
            openLand(w, q.x, q.z) &&
            !w.canalAt(q.x, q.z, 1) &&
            !w.deckAt(q.x, q.z) &&
            !w.nearestRoad(q.x, q.z, 4)?.r.bridge &&
            !g.vehicles.some((o) => o !== v && hyp(o.x - q.x, o.z - q.z) < 3),
        );
    if (!at) return;
    const to = LANDMARKS.map((l) => [l, hyp(l[1] - p.x, l[2] - p.z)]).filter((q) => q[1] > 650 && q[1] < 1900);
    if (!to.length) return;
    const [l] = pick(to),
      D = w.nearestRoad(l[1], l[2], 3, 2);
    if (!D || inField(D.x, D.z)) return;
    const path = w.route(p.x, p.z, D.x, D.z).concat([D.x, D.z]),
      b = g.addVehicle("duke", at.x, at.z, v.yaw, "npc");
    b.v = p.sp;
    b.quest = b.keep = 1;
    b.path_ = path;
    b.pi = w.ahead(path, b.x, b.z);
    b.go = 0;
    audio.play("horn");
    g.ui.toast(`A Duke rider pulls up: “Race to ${l[0]}?” Honk with H to accept.`);
    const C = {
      at: () => (C.on ? [D.x, D.z] : null),
      clean: () => {
        b.path_ = null;
        b.quest = b.keep = 0;
        b.kill = 1;
        g.ui.way = null;
      },
      step: () => {
        if (!C.on) {
          b.pace = Math.max(3, p.sp + clamp((v.x - b.x) * Math.sin(v.yaw) + (v.z - b.z) * Math.cos(v.yaw), 0, 4)); // comes up beside you
          if (g.honked && g.t - g.honked < 0.5 && C.t > 0.4) {
            C.on = 1;
            b.pace = 0;
            g.ui.way = [D.x, D.z];
            g.ui.route = null;
            g.ui.toast("GO! GO! GO!");
            audio.play("bushorn");
          } else if (C.t > 12) this.end("“Maybe next time.”");
          return;
        }
        b.pace =
          Math.min(27.5, 10 + (C.t2 = (C.t2 || 0) + 1 / 60) * 2.5) *
          (g.dist(b) > 90 && hyp(b.x - D.x, b.z - D.z) < hyp(p.x - D.x, p.z - D.z) ? 0.8 : 1);
        const me = hyp(p.x - D.x, p.z - D.z) < 20,
          he = hyp(b.x - D.x, b.z - D.z) < 20;
        if (me) this.end("You won! “Respect!”", 25000, "Street race");
        else if (he || p.mode !== "veh") this.end("The Duke wins this one.", 0);
      },
    };
    return C;
  }
  drive(v, dt) {
    const P = v.path_,
      { w } = this.g;
    while (v.pi < P.length - 2 && hyp(P[v.pi] - v.x, P[v.pi + 1] - v.z) < 5 + v.v * 0.22) v.pi += 2;
    const y = Math.atan2(P[v.pi] - v.x, P[v.pi + 1] - v.z),
      a = angDiff(v.yaw, y);
    v.st = lerp(v.st, clamp(a * 2, -1, 1), 1 - Math.exp(-dt * 7));
    v.yaw += clamp(a * 3.2, -2.4, 2.4) * dt;
    const lim = (v.pace || 0) * (Math.abs(a) > 0.5 ? 0.5 : 1);
    v.v += clamp(lim - v.v, -16 * dt, 9 * dt);
    const o = { x: v.x + Math.sin(v.yaw) * v.v * dt, z: v.z + Math.cos(v.yaw) * v.v * dt, y: v.y };
    w.push(o, 0.5, v.y + 0.4);
    v.x = o.x;
    v.z = o.z;
    this.g.placeVehicle(v, dt);
  }
  // ---- load-shedding: the whole town goes dark
  ev_blackout() {
    if (night.value < 0.5) return;
    const { g } = this;
    power.value = 0;
    audio.play("power");
    g.ui.toast("Batti gayo! The power is out across town.");
    return {
      clean: () => {
        power.value = 1;
      },
      step: () => {
        if (this.cur.t > 40) {
          audio.play("power");
          this.end("Batti aayo! The lights are back.");
        }
      },
    };
  }
  // ---- a wedding procession with a brass band
  ev_wedding() {
    const { g } = this,
      a = g.spot(35, 80, 3);
    if (!a || landAt(g.w, a.q.x, a.q.z) === "wild") return;
    const to = pick(LANDMARKS),
      P = g.w.route(a.q.x, a.q.z, to[1], to[2], true);
    if (P.length < 8 || !openLand(g.w, P[0], P[1]) || g.dist({ x: P[0], z: P[1] }) < 30) return; // they form up within 12 m of the first corner
    const L = [];
    for (let i = 0; i < 12; i++) {
      const o =
        i < 5
          ? BAND
          : i === 5
            ? {
                skin: "#a56c3c",
                top: "#f1e7cf",
                leg: "#efe5cc",
                vest: "#8d1a22",
                hat: "topi",
                long: 1,
                shoe: "#6b1018",
              }
            : i % 2
              ? {
                  skin: "#a8713f",
                  top: "#c2185b",
                  leg: "#8e1540",
                  fem: 1,
                  skirt: pick(["#b03048", "#8a2342", "#c0562a"]),
                }
              : { skin: "#8f5c33", top: pick(["#2b3a5c", "#e8e2d2", "#5a4634"]), leg: "#23262c", long: 1 };
      const q = this.person(o, a.q.x, a.q.z);
      q.lag = (i >> 1) * 1.7;
      q.side = i % 2 ? 0.85 : -0.85;
      L.push(q);
    }
    let d = 12,
      beat = 0,
      near = 0,
      done = 0;
    const len = [];
    let s = 0;
    for (let i = 0; i < P.length; i += 2) {
      if (i) s += hyp(P[i] - P[i - 2], P[i + 1] - P[i - 1]);
      len.push(s);
    }
    const at = (q) => {
      q = clamp(q, 0, s - 0.1);
      let i = 1;
      while (len[i] < q) i++;
      const f = (q - len[i - 1]) / (len[i] - len[i - 1] || 1),
        x0 = P[i * 2 - 2],
        z0 = P[i * 2 - 1],
        dx = P[i * 2] - x0,
        dz = P[i * 2 + 1] - z0,
        l = hyp(dx, dz) || 1;
      return [x0 + dx * f, z0 + dz * f, dx / l, dz / l];
    };
    const C = {
      at: () => [L[5].x, L[5].z],
      clean: () => {
        for (const q of L) this.drop(q);
      },
      prompt: () => (near && !done && g.p.mode === "foot" ? "Dance with the wedding party" : ""),
      act: () => {
        done = 1;
        g.p.sw = 1;
        g.pay(501, "Wedding tika");
        g.p.hp = Math.min(100, g.p.hp + 25);
        audio.play("coin");
        g.ui.toast("You dance, they cheer, and somebody feeds you a laddu.");
      },
      step: (dt) => {
        d += dt * 0.95;
        beat -= dt;
        const D = g.dist(L[5]);
        near = L.some((q) => g.dist(q) < 4);
        if (D < 70 && beat <= 0) {
          beat = 0.46;
          this.b = (this.b || 0) + 1;
          audio.band(this.b, clamp(1 - D / 70, 0, 1));
        }
        if (D < 32 && !C.said) {
          C.said = 1;
          g.ui.toast("A janti! A wedding procession with a band is coming through.");
        }
        for (const q of L) {
          const [x, z, dx, dz] = at(d - q.lag);
          q.x = x - dz * q.side;
          q.z = z + dx * q.side;
          q.y = g.w.surface(q.x, q.z, q.y + 0.5);
          q.yaw += angDiff(q.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 5);
          q.walk += gait(0.95) * dt;
          posePerson(
            q.m,
            "walk",
            q.walk,
            0.95,
            q === L[5]
              ? {}
              : L.indexOf(q) < 5
                ? { work: g.t + q.side }
                : { swing: (Math.sin(g.t * 5 + q.lag * 4) + 1) * 0.42 },
          );
          q.m.position.set(q.x, q.y + (L.indexOf(q) > 5 ? Math.abs(Math.sin(g.t * 6.8 + q.lag * 3)) * 0.07 : 0), q.z);
          q.m.rotation.y = q.yaw;
        }
        if (D > 170 || d > s - 14 || C.t > 170) this.end();
      },
    };
    return C;
  }
  // ---- a rhino wanders into the road
  ev_rhino() {
    const { g } = this,
      a = g.spot(38, 75, 3);
    if (!a) return;
    const { x, z } = a.q,
      late = g.time > 21 || g.time < 5,
      wild = g.w.inPark(x, z) || hyp(x - PARK["Sauraha"][0], z - PARK["Sauraha"][1]) < 2500,
      outer = hyp(x + 60, z + 423) > 2000; // from Lions Chowk, the middle of town
    if (!wild && !(late && outer)) return;
    const r = g.addAnimal("rhino", 0, 0);
    Object.assign(r, { x: a.q.x, z: a.q.z, hx: a.q.x, hz: a.q.z, y: g.w.height(a.q.x, a.q.z), quest: 1, calm: 4 });
    r.on = 1;
    g.ui.toast("People are running. There is a rhino on the road ahead!");
    for (const q of g.peds) if (hyp(q.x - r.x, q.z - r.z) < 26) q.fear = 7;
    return {
      at: () => [r.x, r.z],
      clean: () => {
        r.quest = 0;
        r.hx = r.x;
        if (!r.ridden && !r.dead) {
          const i = g.animals.indexOf(r);
          if (i >= 0 && g.dist(r) > 60) {
            g.scene.remove(r.m);
            g.animals.splice(i, 1);
          }
        }
      },
      step: () => {
        if (g.p.mount === r && !this.cur.rode) {
          this.cur.rode = 1;
          g.pay(12000, "Rhino rider");
          g.ui.toast("You are riding it?! Get it away from the houses.");
        }
        if (r.dead || g.dist(r) > 125 || this.cur.t > 120) this.end(this.cur.rode ? "The street is safe again." : "");
      },
    };
  }
  // ---- a fat wallet on the pavement: keep it or give it back
  ev_wallet() {
    const { g } = this,
      a = this.side(7, 26);
    if (!a) return;
    const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.05, 0.13),
        new THREE.MeshStandardMaterial({
          color: 0x4a2a16,
          roughness: 0.5,
          emissive: 0xffc93c,
          emissiveIntensity: 0.25,
        }),
      ),
      sum = 4000 + ((R() * 9) | 0) * 1000,
      own = LANDMARKS.filter((l) => {
        const d = hyp(l[1] - a.x, l[2] - a.z);
        return d > 250 && d < 1300;
      });
    if (!own.length) return;
    const l = pick(own),
      D = g.w.nearestRoad(l[1], l[2], 4, 2) || { x: l[1], z: l[2] };
    m.position.set(a.x, g.w.height(a.x, a.z) + 0.12, a.z);
    g.scene.add(m);
    const C = {
      at: () => (C.back ? [D.x, D.z] : C.t > 14 ? [a.x, a.z] : null),
      clean: () => {
        m.removeFromParent();
        g.ui.way = null;
      },
      prompt: () => (!C.back && g.p.mode === "foot" && hyp(g.p.x - a.x, g.p.z - a.z) < 1.8 ? "Pick up the wallet" : ""),
      act: () => {
        m.visible = false;
        g.ui.menu(
          "A lost wallet",
          `There is रु ${sum.toLocaleString("en-IN")} inside, and a card with an address near ${l[0]}.`,
          [
            { n: "Take it back to the owner", icon: "heart" },
            { n: "Keep the money", icon: "cash" },
          ],
          (i) => {
            if (i) return this.end("Nobody saw. Probably.", sum, "Found money");
            C.back = 1;
            g.ui.way = [D.x, D.z];
            g.ui.route = null;
            g.ui.toast(`Marked on your map: ${l[0]}.`);
          },
        );
      },
      step: (dt) => {
        m.rotation.y += dt;
        if (C.back) {
          if (hyp(g.p.x - D.x, g.p.z - D.z) < 14 && g.p.sp < 3)
            this.end("The owner nearly cries. “You are a good person.”", sum * 2.6, "Reward");
        } else if (hyp(g.p.x - a.x, g.p.z - a.z) > 110) this.end();
      },
    };
    return C;
  }
}
