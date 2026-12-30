// Places you can walk into. Names and positions are the real businesses on the map; what is inside is the game's own.

import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { DiningRoom } from "./diningRoom.js";
import { DISHES } from "./dishes.js";
import { HomeRooms } from "./homeRooms.js";
import { outfits } from "./outfits.js";
import { ShopRooms } from "./shopRooms.js";
import { PM } from "../models/plates.js";
import { retire } from "../people/bodies.js";
import { gait } from "../people/motion.js";
import { posePerson } from "../people/poses.js";
import { Kit, box, cyl } from "../vehicles/carBodies.js";
import { M, V2, std } from "../world/home.js";
import { cv } from "../world/homeTextures.js";
import { TAU, angDiff, clamp, hyp, lerp, rngOf } from "../world/world.js";

export const rs = (n) => "रु " + Math.round(n).toLocaleString("en-IN");

export const FOOD = [
  // the first ones open the menu; stalls pick from the same list
  { id: "momo", n: "Buff momo, 10 pieces", p: 160, hp: 35, s: 7, d: "Steamed, with tomato and timur achar" },
  { id: "taas", n: "Chitwan taas set", p: 380, hp: 70, s: 9, d: "The local speciality: fried mutton with bhuja" },
  {
    id: "dal",
    n: "Dal bhat, unlimited",
    p: 320,
    hp: 100,
    s: 10,
    d: "Dal bhat power: you do not get tired for 5 minutes",
    power: 300,
  },
  { id: "sekuwa", n: "Sekuwa, 2 sticks", p: 240, hp: 45, s: 7, d: "Charcoal grilled" },
  { id: "samosa", n: "Samosa and tarkari", p: 70, hp: 18, s: 5, d: "Hot from the pan" },
  { id: "chiya", n: "Milk chiya", p: 30, hp: 8, s: 4, d: "Sweet spiced tea. Fills your energy", stam: 1 },
  { id: "jhol", n: "Jhol momo", p: 200, hp: 42, s: 8, d: "Momo swimming in warm sesame and tomato soup" },
  { id: "cmomo", n: "C-momo", p: 210, hp: 42, s: 8, d: "Tossed in hot chilli sauce with capsicum" },
  { id: "chowmein", n: "Buff chowmein", p: 170, hp: 38, s: 7, d: "Wok fried noodles" },
  { id: "thukpa", n: "Thukpa", p: 190, hp: 42, s: 8, d: "Noodle soup from the hills" },
  { id: "samay", n: "Samay baji", p: 350, hp: 65, s: 9, d: "Newari feast: beaten rice, choila, egg, beans" },
  {
    id: "dhido",
    n: "Dhido and gundruk",
    p: 340,
    hp: 90,
    s: 10,
    d: "Buckwheat mash. No tiredness for 4 minutes",
    power: 240,
  },
  { id: "juju", n: "Juju dhau", p: 110, hp: 20, s: 5, d: "King of yoghurts, in a clay bowl", stam: 1 },
  { id: "chatpate", n: "Chatpate", p: 60, hp: 14, s: 5, d: "Puffed rice, noodles, lemon and far too much chilli" },
  { id: "pani", n: "Pani puri, 8 pieces", p: 70, hp: 15, s: 6, d: "One bite each. No spilling" },
  { id: "sel", n: "Sel roti", p: 40, hp: 14, s: 4, d: "Crisp ring of sweet rice bread" },
  { id: "laphing", n: "Spicy laphing", p: 90, hp: 18, s: 5, d: "Cold, slippery and fierce", stam: 1 },
  ...DISHES,
];

export const TABLE = FOOD.slice(0, 13);

const KIND = {
  eat: ["#ffc93c", "Eat at"],
  clothes: ["#e06fd0", "Shop at"],
  bikes: ["#58b7ff", "Visit"],
  cars: ["#58b7ff", "Visit"],
  tractors: ["#58b7ff", "Visit"],
};

export class Places {
  constructor(g, save) {
    this.g = g;
    this.own = new Set(save?.own || ["red", "white", "home"]);
    this.wear = save?.wear || "red";
    g.p.who = save?.who === "richa" ? "richa" : "saurav";
    this.room = null;
    this.rooms = {};
    const { w } = g,
      seen = new Set();
    this.list = [];
    for (const [n, k, x, y, dx, dy] of w.W.doors)
      if (w.inDistrict(x, -y))
        this.list.push({
          n,
          k,
          x,
          z: -y,
          dx,
          dz: -dy,
          get y() {
            return w.height(this.x, this.z);
          },
        });
    void seen;
    this.pads();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0e10);
    this.hemi = new THREE.HemisphereLight(0xfff4e2, 0x8a7660, 1.35);
    this.key = new THREE.SpotLight(0xfff0d8, 60, 16, 1.15, 0.6, 1.4);
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.0006;
    this.fill = [new THREE.PointLight(0xffe2b8, 14, 14, 1.5), new THREE.PointLight(0xffe2b8, 14, 14, 1.5)];
    this.scene.add(this.hemi, this.key, this.key.target, ...this.fill);
    this.redress();
  }
  /** Another graphics setting, or another room: shadows and the light of the sky. */
  redress() {
    this.key.castShadow = !!this.g.view.q.pbr;
    this.scene.environment = this.g.view.env?.texture || null;
  }
  pads() {
    const geo = new THREE.TorusGeometry(0.55, 0.035, 6, 28);
    geo.rotateX(-Math.PI / 2);
    this.padM = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75 });
    this.padI = new THREE.InstancedMesh(geo, this.padM, 60);
    this.padI.setColorAt(0, new THREE.Color());
    this.padI.count = 0;
    this.padI.frustumCulled = false;
    this.g.scene.add(this.padI);
    this.padX = 1e9;
  }
  padStep() {
    const p = this.g.p;
    if (hyp(p.x - this.padX, p.z - this.padZ) < 60) return;
    this.padX = p.x;
    this.padZ = p.z;
    const M4 = new THREE.Matrix4(),
      C = new THREE.Color(),
      m = this.padI;
    let n = 0;
    for (const q of this.list) {
      if (n > 59 || hyp(q.x - p.x, q.z - p.z) > 260) continue;
      m.setMatrixAt(n, M4.makeTranslation(q.x, q.y + 0.12, q.z));
      m.setColorAt(n++, C.set(KIND[q.k][0]));
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  saved() {
    return { own: [...this.own], wear: this.wear, who: this.g.p.who };
  }
  dress(id = this.wear) {
    const L = outfits(this.g.p.who),
      o = L.find((o) => o.id === id) || L[0];
    this.wear = o.id;
    this.g.dress(o.f);
  }
  be(who) {
    this.g.p.who = who;
    this.dress();
  }
  nearest() {
    const p = this.g.p;
    if (p.mode !== "foot" || p.mount) return null;
    let b = null,
      bd = 1.5;
    for (const q of this.list) {
      const d = hyp(p.x - q.x, p.z - q.z);
      if (d < bd && Math.abs(p.y - q.y) < 1.8) {
        bd = d;
        b = q;
      }
    }
    return b;
  }
  spot() {
    const p = this.g.p,
      R = this.room;
    if (!R || R.busy) return null;
    const x = p.x - R.ox,
      z = p.z - R.oz;
    let b = null,
      bd = 9;
    for (const s of R.spots) {
      const d = hyp(x - s.x, z - s.z) - s.r;
      if (d < 0 && d - (s.pri || 0) < bd) {
        bd = d - (s.pri || 0);
        b = s;
      }
    }
    return b;
  }
  prompt() {
    if (this.room) return this.spot()?.t || "";
    const q = this.nearest();
    return q ? (this.g.stars() ? "Lose the police first" : `${KIND[q.k][1]} ${q.n}`) : "";
  }
  use() {
    if (this.room) {
      const s = this.spot();
      if (s && this.g.t - (this.lt || -9) > 0.35) {
        this.lt = this.g.t;
        s.f();
      }
      return true;
    }
    const q = this.nearest();
    if (!q) return false;
    if (this.g.stars()) {
      this.g.ui.toast("Nobody lets you in with police behind you.");
      return true;
    }
    this.enter(q.k, q);
    return true;
  }
  // ---------- going in and out: the street pauses while you are indoors
  enter(kind, at) {
    const { g } = this,
      p = g.p;
    if (this.fading) return;
    this.fading = 1;
    g.ui.fade(true);
    audio.play("door");
    const f_ = g.talk.walk ? g.talk.o : g.talk.with,
      pal = f_ && !f_.dead && g.peds.includes(f_) && g.dist(f_) < 16 ? f_ : null;
    g.talk.with = null;
    const tk = (this.tk = (this.tk || 0) + 1);
    const go = () => {
      if (this.tk !== tk) {
        g.ui.fade(false);
        return;
      } /* moved away while the screen was black */
      cv.bin = [];
      const R = (this.room = this.build(kind, at));
      R.trash = cv.bin;
      cv.bin = null;
      R.at = at;
      R.back = { x: at.x, z: at.z, y: p.y, yaw: Math.atan2(at.dx, at.dz) };
      R.ox = at.x;
      R.oz = at.z;
      g.w.room = R;
      g.scene.remove(p.mesh);
      R.G.add(p.mesh);
      this.scene.add(R.G);
      R.G.position.set(0, 0, 0);
      R.in.position.set(R.ox, 6000, R.oz);
      g.view.indoor = this.scene;
      this.redress();
      this.scene.environmentIntensity = 0.22;
      p.x = R.ox + (R.start?.[0] ?? 0);
      p.z = R.oz + (R.start?.[1] ?? 1.1);
      p.y = 6000;
      p.vy = p.kx = p.kz = 0;
      p.yaw = 0;
      p.sp = 0;
      g.camYaw = Math.PI;
      g.camPitch = 0.22;
      g.ty = undefined;
      g.cl = 2.4;
      const L = R.light || [0, 2.9, R.d * 0.5];
      this.key.position.set(R.ox + L[0], 6000 + L[1], R.oz + L[2]);
      this.key.target.position.set(R.ox + L[0], 6000, R.oz + L[2] + 0.3);
      this.key.intensity = R.power || 20;
      this.key.distance = R.w > 14 ? 26 : 16;
      this.fill.forEach((l, i) => {
        l.position.set(R.ox + (i ? 1 : -1) * R.w * 0.3, 6002.5, R.oz + R.d * (i ? 0.3 : 0.72));
        l.intensity = R.w > 14 ? 13 : 8.5;
        l.distance = R.w > 14 ? 24 : 13;
      });
      this.dressName(R, at.n);
      if (pal) this.bring(R, pal);
      g.ui.place(at.n);
      g.cs = null;
      g.lookT = 9;
      if (!g.ui.instant || g.ui.shots) g.arrive = { t: 0, T: 1.25 };
      g.ui.fade(false);
      this.fading = 0;
    };
    if (g.ui.instant) go();
    else setTimeout(go, 330);
  }

  clear(R) {
    retire(R.G);
    for (const t of R.trash || []) t.dispose();
    R.G.traverse((o) => {
      if (o.isMesh && !o.isSkinnedMesh && !o.parent?.userData.wheels && o.geometry && !o.geometry.userData.kit)
        o.geometry.dispose();
    });
  } // the room's own signs, floors and furniture
  stop() {
    const e = this.meal;
    if (!e) return;
    e.M?.end(1);
    this.meal = null;
    if (this.room) this.room.busy = 0;
    this.g.p.pose = null;
  } // the meal is over, finished or not
  quit() {
    const { g } = this,
      R = this.room;
    if (!R) {
      if (this.fading) {
        this.tk++;
        this.fading = 0;
      }
      return;
    }
    this.stop();
    this.part(R, 1);
    this.room = g.w.room = g.view.indoor = null;
    this.fading = 0;
    R.G.remove(g.p.mesh);
    this.scene.remove(R.G);
    this.clear(R);
    g.scene.add(g.p.mesh);
    g.ty = undefined;
    g.nr = null;
  } // out of the room at once, wherever the player goes next
  leave(then) {
    const { g } = this,
      p = g.p,
      R = this.room;
    if (!R || this.fading) return;
    this.stop();
    this.fading = 1;
    g.ui.fade(true);
    audio.play("door");
    const go = () => {
      if (this.room !== R) {
        this.fading = 0;
        g.ui.fade(false);
        return;
      }
      this.room = null;
      g.w.room = null;
      g.view.indoor = null;
      const pal = this.part(R);
      R.G.remove(p.mesh);
      this.scene.remove(R.G);
      this.clear(R);
      g.scene.add(p.mesh);
      const b = R.back;
      Object.assign(p, {
        x: b.x,
        z: b.z,
        y: g.w.surface(b.x, b.z, b.y + 1),
        yaw: b.yaw,
        sp: 0,
        vy: 0,
        kx: 0,
        kz: 0,
        pose: null,
      });
      g.arrive = null;
      g.cs = null;
      {
        /* out of the door: the camera waits where it has room, never with its back in the wall you came out of */ let best =
          -1;
        for (const q of [Math.PI, 2.35, -2.35, 1.6, -1.6, 0.8, -0.8]) {
          const A = b.yaw + q,
            c = g.clear(p.x, p.y + 1.5, p.z, p.x + Math.sin(A) * 3.6, p.y + 2, p.z + Math.cos(A) * 3.6),
            s = c + (Math.abs(q) > 3 ? 0.25 : Math.abs(q) > 2 ? 0.12 : 0);
          if (s > best) {
            best = s;
            g.camYaw = A;
          }
        }
      }
      g.ty = undefined;
      g.nr = null;
      g.ui.place("");
      if (pal) g.talk.again(pal);
      then?.();
      g.ui.fade(false);
      this.fading = 0;
      g.ui.save?.();
    };
    if (g.ui.instant) go();
    else setTimeout(go, 330);
  }
  dressName(R, n) {
    if (!R.sign) return;
    const c = R.sign.image,
      k = c.getContext("2d");
    k.fillStyle = R.signBg || "#7a1f16";
    k.fillRect(0, 0, c.width, c.height);
    k.strokeStyle = "#f0d48a";
    k.lineWidth = 6;
    k.strokeRect(8, 8, c.width - 16, c.height - 16);
    k.fillStyle = "#fff3d6";
    k.textAlign = "center";
    k.textBaseline = "middle";
    let z = 74;
    do k.font = `bold ${z}px 'Yatra One','Noto Sans Devanagari',sans-serif`;
    while (k.measureText(n).width > c.width - 70 && --z > 20);
    k.fillText(n, c.width / 2, c.height / 2 + 4);
    R.sign.needsUpdate = true;
  }
  shell(w, d, h, floorT, wallC, dado) {
    const G = new THREE.Group(),
      IN = new THREE.Group(),
      K = new Kit();
    G.add(IN);
    const R = { G, in: IN, K, w, d, h, y: 6000, boxes: [], spots: [], anim: [], people: [], start: [0, 1.1] };
    const mesh = (R.mesh = (geo, m, o = {}) => {
      const q = new THREE.Mesh(geo, m);
      q.castShadow = o.cast !== false;
      q.receiveShadow = true;
      (o.to || IN).add(q);
      return q;
    });
    const fg = new THREE.PlaneGeometry(w, d);
    fg.rotateX(-Math.PI / 2);
    {
      const u = fg.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) * w) / 2.4, (u.getY(i) * d) / 2.4);
    }
    mesh(fg, new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.34, color: 0xd8d4cc }), {
      cast: false,
    }).position.set(0, 0, d / 2);
    const cg = mesh(new THREE.PlaneGeometry(w, d), std(0xf3efe6, 0.9), { cast: false });
    cg.rotation.x = Math.PI / 2;
    cg.position.set(0, h, d / 2);
    const wm = std(wallC, 0.88),
      dm = std(dado ?? 0, 0.7),
      wall = (x, z, l, ry) => {
        for (const [m, y0, y1, o] of dado === null
          ? [[wm, 0, h, 0]]
          : [
              [wm, 1.05, h, 0],
              [dm, 0, 1.05, 0.012],
              [M.wood2, 1.03, 1.1, 0.03],
            ]) {
          const q = mesh(new THREE.PlaneGeometry(l, y1 - y0), m, { cast: false });
          q.position.set(x + Math.sin(ry) * o, (y0 + y1) / 2, z + Math.cos(ry) * o);
          q.rotation.y = ry;
        }
      };
    wall(0, d, w, Math.PI);
    wall(-w / 2, d / 2, d, Math.PI / 2);
    wall(w / 2, d / 2, d, -Math.PI / 2);
    wall(0, 0, w, 0);
    K.put("wood", box(1.5, 0.1, 0.12), 0, 2.3, 0.06);
    for (const s of [-0.72, 0.72]) K.put("wood", box(0.1, 2.3, 0.12), s, 1.15, 0.06);
    K.put("glass", box(1.34, 2.2, 0.04), 0, 1.12, 0.05);
    K.put("gold", box(0.04, 0.3, 0.06), 0.5, 1.1, 0.1);
    R.spots.push({ x: 0, z: 0.5, r: 1.05, t: "Leave", f: () => this.leave() });
    R.solid = (x0, z0, x1, z1, hh = 1) => R.boxes.push([x0, z0, x1, z1, hh]);
    R.man = (m, x, z, yaw, st = "idle") => {
      m.position.set(x, 0, z);
      m.rotation.y = yaw;
      IN.add(m);
      const q = { m, x, z, yaw, st, s: Math.random() * 9 };
      R.people.push(q);
      return q;
    };
    R.fan = (x, z) => {
      const f = new THREE.Group();
      f.position.set(x, h - 0.45, z);
      const q = new Kit();
      q.put("steel", cyl(0.012, 0.012, 0.45, 6), 0, 0.22, 0);
      q.put("cream", cyl(0.11, 0.09, 0.1, 16), 0, 0, 0);
      for (let i = 0; i < 3; i++)
        q.put(
          "cream",
          new THREE.BoxGeometry(0.62, 0.01, 0.13),
          Math.cos((i / 3) * TAU) * 0.42,
          0,
          Math.sin((i / 3) * TAU) * 0.42,
          0.1,
          (-i / 3) * TAU,
        );
      const o = q.done();
      for (const k in o) mesh(o[k], M[k], { to: f });
      IN.add(f);
      R.anim.push((t, dt) => (f.rotation.y += dt * 7));
    };
    R.tube = (x, z, l = 1.2, ry = 0) => {
      const q = mesh(new THREE.BoxGeometry(l, 0.05, 0.07), new THREE.MeshBasicMaterial({ color: 0xfdfcf4 }), {
        cast: false,
      });
      q.position.set(x, h - 0.05, z);
      q.rotation.y = ry;
    };
    R.board = (wd, hh, x, y, z, ry, f, cw = 1024) => {
      const c = document.createElement("canvas");
      c.width = cw;
      c.height = Math.round((cw * hh) / wd);
      f?.(c.getContext("2d"), c.width, c.height);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      cv.bin?.push(t);
      t.anisotropy = 8;
      const q = mesh(
        new THREE.PlaneGeometry(wd, hh),
        new THREE.MeshStandardMaterial({
          map: t,
          roughness: 0.6,
          emissive: 0xffffff,
          emissiveMap: t,
          emissiveIntensity: 0.18,
        }),
        { cast: false },
      );
      q.position.set(x, y, z);
      q.rotation.y = ry;
      return t;
    };
    R.done = () => {
      const q = K.done();
      for (const k in q) mesh(q[k], M[k] || EX[k] || PM[k] || V2[k], { cast: k !== "glassy" });
      return R;
    };
    return R;
  }
  build(kind, at) {
    const k = kind === "bikes" || kind === "cars" || kind === "tractors" ? kind : kind;
    if (kind === "garage" || kind === "eat" || !this.rooms[k]) this.rooms[k] = this["mk_" + kind](at);
    return this.rooms[k];
  }

  // the people inside: sitting and eating, working, walking a dish over, or talking to you
  folk(q, dt, R, p) {
    const t = this.t + q.s,
      o = q.ob,
      me = [p.x - R.ox - q.x, p.z - R.oz - q.z],
      face = Math.atan2(me[0], me[1]),
      turn = (y, k = 6) => {
        q.m.rotation.y += angDiff(q.m.rotation.y, y) * Math.min(1, dt * k);
      },
      talk = o?.speak > 0.1 ? t : 0;
    if (q.way) {
      const W = q.way,
        P = W.P[W.i],
        dx = P[0] - q.x,
        dz = P[1] - q.z,
        d = hyp(dx, dz);
      if (d < 0.08) {
        if (++W.i >= W.P.length) {
          W.at?.();
          q.way = W.home ? { P: W.home, i: 0 } : null;
        }
        return;
      }
      const v = 1.35;
      q.x += (dx / d) * Math.min(d, v * dt);
      q.z += (dz / d) * Math.min(d, v * dt);
      q.wk = (q.wk || 0) + gait(v) * dt;
      turn(Math.atan2(dx, dz), 9);
      posePerson(q.m, "walk", q.wk, v, W.dish ? { carry: 1 } : {});
      q.m.position.set(q.x, 0, q.z);
      if (q.tray) q.tray.visible = !!W.dish;
      return;
    }
    if (q.tray) q.tray.visible = false;
    if (q.st === "guest") return this.guestStep(q, dt, R, p);
    if (q.st === "sit") {
      if (q.meal && q.meal.step(dt, talk) && q.c) {
        q.meal.end(1);
        q.meal = null;
        q.thank = 1;
      }
      if (q.c && !q.meal && !this.meal) {
        q.st = "guest";
        q.v = 0;
        q.x += q.seat.x > 0 ? -0.62 : 0.62;
        q.m.position.y = 0;
        if (q.thank) {
          q.thank = 0;
          q.ob.mood = (q.ob.mood || 0) + 1;
          this.g.talk.say1(q.ob, "g_ty");
        }
        return;
      }
      const lk = o?.talk ? clamp(angDiff(q.yaw, face), -1.1, 1.1) : 0;
      q.lk = lerp(q.lk || 0, lk, Math.min(1, dt * 5));
      posePerson(q.m, "sit", t, 0, q.meal && !o?.talk ? { dine: q.meal } : { look: q.lk, talk });
      if (q.lk && !q.meal) q.m.userData.B.head.rotation.y = q.lk;
    } else {
      posePerson(
        q.m,
        "idle",
        q.st === "stand" ? 0 : t,
        0,
        o?.talk ? { talk } : q.st === "work" ? { work: t } : { talk },
      );
      if (o?.talk) turn(face);
      else if (q.st === "idle" || q.st === "work") turn(q.yaw + (q.st === "idle" ? Math.sin(t * 0.4) * 0.2 : 0), 3);
    }
    q.m.position.y = q.y || 0;
  }

  // ---------- per frame ----------
  step(dt) {
    this.padStep();
    this.t = (this.t || 0) + dt;
    this.padM.opacity = 0.5 + Math.sin(this.t * 3) * 0.25;
    const R = this.room,
      p = this.g.p;
    if (!R) return;
    for (const f of R.anim) f(this.t, dt);
    for (const q of R.people) this.folk(q, dt, R, p);
    if (this.meal) this.dineStep(dt, R, p);
  }
}

export const EX = {
  noodle: std(0xe2b964, 0.5),
  redmomo: std(0xc9542f, 0.35),
  dhido: std(0x7a5a3c, 0.7),
  juju: std(0xf3ead2, 0.35),
  laph: std(0xead58c, 0.25),
  paper: new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.9, side: THREE.DoubleSide }),
  chair: std(0x9c2b22, 0.45),
  glassy: new THREE.MeshStandardMaterial({ color: 0xdcecf2, roughness: 0.04, transparent: true, opacity: 0.22 }),
  tea: std(0xa8703a, 0.3),
  cola: std(0x2a0f0a, 0.1),
  dough: std(0xefe6d2, 0.55),
  achar: std(0xc2491c, 0.4),
  rice: std(0xf6f3ea, 0.85),
  meat: std(0x5f2c18, 0.6),
  fried: std(0xb97a34, 0.75),
  leafy: std(0x3f7a34, 0.8),
  cloth1: std(0xb3283a, 0.95),
  cloth2: std(0x2c5a8f, 0.95),
  cloth3: std(0x2f7560, 0.95),
  cloth4: std(0xe0b23c, 0.95),
  cloth5: std(0xe8e3d8, 0.95),
  lamp2: new THREE.MeshBasicMaterial({ color: 0xffe2a8 }),
};

export const tileT = (a, b) => {
  const t = cv(256, 256, (g) => {
    const r = rngOf(3);
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 2; x++) {
        g.fillStyle = (x + y) % 2 ? a : b;
        g.fillRect(x * 128, y * 128, 128, 128);
        for (let i = 0; i < 40; i++) {
          g.strokeStyle = `rgba(${r() < 0.5 ? "255,255,255" : "90,80,70"},${r() * 0.1})`;
          g.beginPath();
          const X = x * 128 + r() * 128,
            Y = y * 128 + r() * 128;
          g.moveTo(X, Y);
          g.lineTo(X + r() * 40 - 20, Y + r() * 40 - 20);
          g.stroke();
        }
        g.strokeStyle = "rgba(60,52,44,.5)";
        g.strokeRect(x * 128 + 0.5, y * 128 + 0.5, 127, 127);
      }
  });
  return t;
};

Object.assign(Places.prototype, DiningRoom, ShopRooms, HomeRooms);
