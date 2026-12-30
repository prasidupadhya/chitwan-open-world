// Street food: carts and tea stalls beside the real roads, open to the pavement.
import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { EX, FOOD } from "./interiors.js";
import { makePed, makePerson } from "../people/cast.js";
import { Meal } from "../people/eating.js";
import { L as TALKL } from "../people/lines.js";
import { posePerson } from "../people/poses.js";
import { night, power } from "../render/sharedUniforms.js";
import { Kit, ball, box, cyl, tube } from "../vehicles/carBodies.js";
import { M, std } from "../world/home.js";
import { cv } from "../world/homeTextures.js";
import { TAU, clamp, hyp } from "../world/world.js";

const F = (id) => FOOD.find((f) => f.id === id),
  KINDS = {
    momo: { t: "म:म:  MO:MO", bg: "#c32121", v: "momo cart", menu: ["momo", "jhol", "cmomo"] },
    chat: { t: "चटपटे · पानीपुरी", bg: "#0f7a52", v: "chatpate cart", menu: ["chatpate", "pani", "samosa"] },
    sekuwa: { t: "सेकुवा कर्नर", bg: "#8a3b12", v: "sekuwa grill", menu: ["sekuwa", "taas"] },
    chiya: { t: "चिया पसल", bg: "#1f4e8c", v: "tea stall", menu: ["chiya", "sel", "samosa"] },
    laphing: { t: "लाफिङ · थुक्पा", bg: "#b8860b", v: "laphing stall", menu: ["laphing", "thukpa", "chowmein"] },
  };
const WHERE = [
  ["momo", -470, -960],
  ["chat", -395, -880],
  ["chiya", -520, -905],
  ["sekuwa", -350, -1235],
  ["momo", -330, -1250],
  ["chat", -300, -1262],
  ["chiya", -150, -1235],
  ["momo", -205, -770],
  ["laphing", -120, -650],
  ["momo", -45, -455],
  ["chat", 5, -395],
  ["sekuwa", 60, -330],
  ["chiya", 240, 90],
  ["momo", 430, 60],
  ["chat", 480, 40],
  ["momo", 445, 770],
  ["chiya", 400, 840],
  ["laphing", 520, 800],
  ["momo", 960, 640],
  ["chiya", 1010, 720],
  ["chat", 900, 540],
  ["momo", 830, 1920],
  ["sekuwa", 870, 1990],
  ["chiya", 1160, 2110],
  ["momo", 1205, 2090],
  ["momo", 560, -1600],
  ["chiya", 530, -1660],
  ["laphing", 380, 960],
  ["momo", 640, -270],
  ["chiya", 1250, 260],
];
export class Stalls {
  constructor(g) {
    this.g = g;
    this.list = WHERE.map(([k, x, z]) => ({ k, x, z, y: 0, dx: 0, dz: 1, ry: 0, wait: 1 }));
  }
  pitch(S) {
    // find a free pitch by the road once that street has loaded
    const { w } = this.g,
      { k, x, z } = S;
    if (!w.ready(x, z)) return;
    S.wait = 0;
    for (let r = 0; r < 90; r += 6)
      for (let a = 0; a < 8; a++) {
        const q = w.nearestRoad(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r, 3);
        if (!q || q.r.bridge) continue;
        for (const s of [1, -1]) {
          const f = q.r.w / 2 + 1.75,
            o = { x: q.x - q.dz * s * f, z: q.z + q.dx * s * f },
            dx = q.dz * s,
            dz = -q.dx * s,
            free = [
              [0, 0],
              [1.2, 0],
              [-1.2, 0],
              [0, 1.1],
              [0, -1.3],
            ].every(([i, j]) => {
              const X = o.x + q.dx * i + dx * j,
                Z = o.z + q.dz * i + dz * j,
                n = w.nearestRoad(X, Z, 5);
              return (
                !w.buildingAt(X, Z) &&
                !w.canalAt(X, Z, 0.6) &&
                w.zone(X, Z) === "chitwan" &&
                (!n || n.d > n.r.w / 2 + (j > 0 ? 0.1 : 0.5))
              );
            }),
            t = { ...o, y: w.height(o.x, o.z) };
          if (
            !free ||
            w.pushPosts(t, 1.1) ||
            this.list.some((l) => l !== S && !l.wait && l.k && hyp(l.x - o.x, l.z - o.z) < 9)
          )
            continue;
          Object.assign(S, { k, ...o, dx, dz, y: w.height(o.x, o.z), ry: Math.atan2(dx, dz) });
          for (const i of [-0.6, 0.6]) w.addPost(S.x + Math.cos(S.ry) * i, S.z - Math.sin(S.ry) * i, 0.62);
          return;
        }
      }
    this.list.splice(this.list.indexOf(S), 1);
  }
  build(s) {
    const K = new Kit(),
      G = (s.G = new THREE.Group()),
      D = KINDS[s.k];
    G.position.set(s.x, s.y, s.z);
    G.rotation.y = s.ry;
    const mesh = (geo, m) => {
      const q = new THREE.Mesh(geo, m);
      q.castShadow = q.receiveShadow = true;
      G.add(q);
      return q;
    };
    const cart = (c, wh = 1) => {
      K.put(c, box(1.9, 0.62, 0.86, 0.02), 0, 0.62, 0);
      K.put("steel", box(2, 0.04, 0.96, 0.01), 0, 0.95, 0);
      if (wh)
        for (const x of [-0.72, 0.72])
          for (const z of [0.46, -0.46]) {
            K.put("rubber", new THREE.TorusGeometry(0.29, 0.03, 8, 24), x, 0.31, z);
            for (let i = 0; i < 6; i++)
              K.put("steel", new THREE.BoxGeometry(0.012, 0.56, 0.012), x, 0.31, z, 0, 0, (i / 6) * Math.PI);
          }
      for (const x of [-0.94, 0.94])
        for (const z of [-0.42, 0.42]) K.put("steel", cyl(0.018, 0.018, 1.35, 8), x, 1.6, z);
    };
    const umbrella = (x, z, a, b) => {
        K.put("steel", cyl(0.022, 0.022, 2.6, 8), x, 1.3, z);
        for (let i = 0; i < 8; i++) {
          const g = new THREE.BufferGeometry(),
            p = [x, 2.72, z],
            A = (i / 8) * TAU,
            B = ((i + 1) / 8) * TAU,
            q = (t) => [x + Math.cos(t) * 1.35, 2.28, z + Math.sin(t) * 1.35];
          g.setAttribute(
            "position",
            new THREE.Float32BufferAttribute([...p, ...q(B), ...q(A), ...p, ...q(A), ...q(B)], 3),
          );
          g.computeVertexNormals();
          K.put(i % 2 ? a : b, g);
        }
      },
      stool = (x, z, c = "chair") => {
        K.put(c, cyl(0.15, 0.15, 0.03, 16), x, 0.43, z);
        for (let i = 0; i < 4; i++)
          K.put(
            c,
            cyl(0.013, 0.018, 0.42, 6),
            x + Math.cos(i * 1.57 + 0.8) * 0.11,
            0.21,
            z + Math.sin(i * 1.57 + 0.8) * 0.11,
          );
      };
    if (s.k === "momo") {
      cart("maroon");
      for (const [x, n] of [
        [-0.55, 4],
        [-0.05, 3],
      ]) {
        for (let i = 0; i < n; i++) {
          K.put("steel", cyl(0.23, 0.23, 0.1, 24), x, 1.03 + i * 0.108, 0);
          K.put("steel", new THREE.TorusGeometry(0.232, 0.008, 6, 26).rotateX(Math.PI / 2), x, 1.08 + i * 0.108, 0);
        }
        K.put("steel", ball(0.23, 0.09, 0.23), x, 1.02 + n * 0.108, 0);
        K.put("black", ball(0.025, 0.025, 0.025, 8), x, 1.12 + n * 0.108, 0);
      }
      K.put("steel", cyl(0.17, 0.15, 0.07, 24), 0.55, 1, -0.05);
      for (let i = 0; i < 14; i++)
        K.put(
          "dough",
          ball(0.03, 0.024, 0.03, 10),
          0.55 + Math.cos(i * 2.4) * 0.032 * Math.sqrt(i),
          1.05 + (i < 5 ? 0.025 : 0),
          -0.05 + Math.sin(i * 2.4) * 0.032 * Math.sqrt(i),
        );
      for (const [x, m] of [
        [0.38, "achar"],
        [0.58, "leafy"],
        [0.78, "tea"],
      ]) {
        K.put("steel", cyl(0.06, 0.05, 0.09, 16), x, 1.01, 0.28);
        K.put(m, cyl(0.052, 0.052, 0.01, 16), x, 1.055, 0.28);
      }
      umbrella(0, -0.62, "tentR", "tentW");
      s.smoke = [
        [-0.55, 1.55],
        [-0.05, 1.45],
      ];
    }
    if (s.k === "chat") {
      cart("green2");
      K.put("glassy", box(1.5, 0.46, 0.6, 0.01), 0, 1.2, 0);
      for (let i = 0; i < 60; i++)
        K.put(
          "fried",
          ball(0.028, 0.026, 0.028, 8),
          -0.6 + (i % 12) * 0.06,
          1 + ((i / 24) | 0) * 0.05,
          -0.18 + (((i / 12) | 0) % 2) * 0.06,
        );
      for (const [x, m] of [
        [0.15, "rice"],
        [0.3, "leafy"],
        [0.45, "achar"],
        [0.6, "gold"],
      ]) {
        K.put("steel", cyl(0.06, 0.05, 0.08, 14), x, 1.01, 0.1);
        K.put(m, ball(0.052, 0.03, 0.052, 10), x, 1.05, 0.1);
      }
      K.put("pot", cyl(0.17, 0.13, 0.3, 18), 0.72, 1.12, -0.24);
      umbrella(-0.1, -0.62, "tentG", "tentY");
    }
    if (s.k === "sekuwa") {
      cart("black", 0);
      K.put("black", box(1.5, 0.2, 0.42, 0.02), -0.1, 1.07, 0);
      K.put("ember", box(1.4, 0.02, 0.34, 0.004), -0.1, 1.14, 0);
      for (let i = 0; i < 11; i++) {
        const x = -0.75 + i * 0.125;
        K.put("steel", cyl(0.004, 0.004, 0.6, 5), x, 1.21, 0.04, Math.PI / 2);
        for (let j = 0; j < 6; j++) K.put("meat", ball(0.022, 0.018, 0.024, 8), x, 1.215, -0.14 + j * 0.052);
      }
      umbrella(0, -0.62, "tentR", "tentY");
      s.smoke = [
        [-0.5, 1.3],
        [0, 1.3],
        [0.4, 1.3],
      ];
    }
    if (s.k === "chiya") {
      cart("cloth2", 0);
      K.put("steel", cyl(0.16, 0.19, 0.24, 22), -0.5, 1.09, 0);
      K.put(
        "steel",
        tube(
          [
            [-0.36, 1.05, 0],
            [-0.24, 1.13, 0],
            [-0.2, 1.22, 0],
          ],
          0.022,
          8,
        ),
      );
      K.put(
        "black",
        tube(
          [
            [-0.62, 1.2, 0],
            [-0.5, 1.36, 0],
            [-0.38, 1.2, 0],
          ],
          0.012,
          10,
        ),
      );
      K.put("black", cyl(0.2, 0.2, 0.05, 20), -0.5, 0.985, 0);
      for (let i = 0; i < 12; i++) {
        K.put("glassy", cyl(0.034, 0.027, 0.09, 12), -0.05 + (i % 4) * 0.09, 1.02, -0.1 + (i >> 2) * 0.1);
        if (i < 5) K.put("tea", cyl(0.03, 0.025, 0.065, 12), -0.05 + (i % 4) * 0.09, 1.01, -0.1 + (i >> 2) * 0.1);
      }
      for (let i = 0; i < 9; i++)
        K.put(
          "fried",
          new THREE.TorusGeometry(0.085, 0.017, 8, 22).rotateX(Math.PI / 2),
          0.62 + (i % 2) * 0.02,
          1 + i * 0.03,
          0.05,
        );
      umbrella(0, -0.62, "tentB", "tentW");
      K.put("wood", box(1.7, 0.05, 0.28, 0.01), 0, 0.44, 1.55);
      for (const x of [-0.7, 0.7]) K.put("wood", box(0.06, 0.42, 0.24), x, 0.21, 1.55);
      s.smoke = [[-0.2, 1.24]];
    }
    if (s.k === "laphing") {
      cart("gold2");
      for (let i = 0; i < 6; i++) K.put("laph", box(0.3, 0.035, 0.22, 0.012), -0.5, 0.99 + i * 0.037, 0);
      for (const [x, m] of [
        [0, "achar"],
        [0.2, "tea"],
        [0.4, "leafy"],
        [0.6, "rice"],
      ]) {
        K.put("steel", cyl(0.075, 0.06, 0.1, 16), x, 1.02, 0.05);
        K.put(m, cyl(0.066, 0.066, 0.012, 16), x, 1.07, 0.05);
      }
      K.put("steel", cyl(0.2, 0.17, 0.2, 22), 0.55, 1.08, -0.22);
      umbrella(0, -0.62, "tentY", "tentR");
      s.smoke = [[0.55, 1.25]];
    }
    if (s.k !== "chiya")
      for (const [x, z] of [
        [-1.35, 0.75],
        [1.35, 0.8],
        [1.55, 0.2],
      ])
        stool(x, z);
    K.put("bulb", ball(0.045, 0.06, 0.045, 10), 0, 2.08, 0.1);
    K.put("black", cyl(0.004, 0.004, 0.3, 4), 0, 2.26, 0.1);
    const o = K.done();
    for (const k in o) mesh(o[k], M[k] || EX[k] || SX[k]);
    const t = cv(512, 128, (c) => {
        c.fillStyle = D.bg;
        c.fillRect(0, 0, 512, 128);
        c.strokeStyle = "#ffe08a";
        c.lineWidth = 6;
        c.strokeRect(6, 6, 500, 116);
        c.fillStyle = "#fff";
        c.textAlign = "center";
        c.textBaseline = "middle";
        let z = 66;
        do c.font = `bold ${z}px 'Yatra One','Noto Sans Devanagari',sans-serif`;
        while (c.measureText(D.t).width > 470 && --z > 20);
        c.fillText(D.t, 256, 68);
      }),
      sg = mesh(
        new THREE.PlaneGeometry(1.7, 0.42),
        new THREE.MeshStandardMaterial({
          map: t,
          roughness: 0.6,
          emissive: 0xffffff,
          emissiveMap: t,
          emissiveIntensity: 0.1,
        }),
      );
    sg.position.set(0, 2.04, 0.46);
    {
      const bk = mesh(sg.geometry, sg.material);
      bk.position.set(0, 2.04, 0.45);
      bk.rotation.y = Math.PI;
    }
    s.sign = sg.material;
    const s2 = mesh(new THREE.PlaneGeometry(1.8, 0.5), sg.material);
    s2.position.set(0, 0.62, 0.445);
    const v = [
      makePerson({ skin: "#8f5c33", top: "#e9e4d6", leg: "#4a4f55", vest: D.bg, hat: "topi", long: 1 }),
      makePerson({ skin: "#a8713f", top: "#b03048", leg: "#5a2a3c", fem: 1, skirt: "#7a2440" }),
    ][this.list.indexOf(s) % 2];
    v.position.set(0.1, 0, -0.95);
    G.add(v);
    s.people = [[v, "work", 0]];
    const n = 1 + (this.list.indexOf(s) % 3);
    for (let i = 0; i < n; i++) {
      const c = makePed(this.list.indexOf(s) * 3 + i);
      if (s.k === "chiya") {
        c.position.set(-0.55 + i * 0.55, -0.02, 1.55);
        c.rotation.y = Math.PI;
        s.people.push([c, "sit", i * 2.3]);
      } else if (i < 2) {
        const [x, z] = [
          [-1.35, 0.75],
          [1.35, 0.8],
        ][i];
        c.position.set(x, -0.02, z);
        c.rotation.y = i ? -2.2 : 2.2;
        s.people.push([c, "sit", i * 2.3]);
      } else {
        c.position.set(-0.2, 0, 1.35);
        c.rotation.y = Math.PI;
        s.people.push([c, "stand", 4]);
      }
      G.add(c);
      {
        const id = s.k === "chiya" ? "chiya" : KINDS[s.k].menu[0],
          sit = s.people.at(-1)[1] === "sit",
          k = 1 / c.scale.y,
          pl = this.g.places.plate(
            id,
            {
              mesh: (geo, m, o) => {
                const q = new THREE.Mesh(geo, m);
                o.to.add(q);
                return q;
              },
              in: c,
            },
            0,
            0,
            0,
          ),
          y = sit ? 0.8 : 1.14,
          z = sit ? 0.36 : 0.34;
        pl.position.set(0.03 * k, y * k, z * k);
        pl.scale.setScalar(k * 0.9);
        (s.meals ||= [])[s.people.length - 1] = new Meal(c, id, pl, [0.03, y + 0.012, z], {
          hold: id !== "chiya",
          loop: 1,
          vol: 0,
          u: (i * 0.37) % 1,
        });
      }
    }
    this.puff ||= new THREE.SpriteMaterial({
      map: cv(64, 64, (c) => {
        const q = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        q.addColorStop(0, "rgba(255,255,255,.55)");
        q.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = q;
        c.fillRect(0, 0, 64, 64);
      }),
      transparent: true,
      depthWrite: false,
    });
    s.puffs = [];
    for (const [x, y] of s.smoke || [])
      for (let i = 0; i < 4; i++) {
        const q = new THREE.Sprite(this.puff.clone());
        G.add(q);
        s.puffs.push([q, x, y, i / 4, s.k === "sekuwa" ? 1.6 : 1]);
      }
    this.g.scene.add(G);
  }
  near() {
    const p = this.g.p;
    if (p.mode !== "foot" || p.mount || p.pose || this.meal) return null;
    return this.list.find((s) => s.G && hyp(p.x - s.x - s.dx * 1.15, p.z - s.z - s.dz * 1.15) < 1.25) || null;
  }
  serve(s, L) {
    const { g } = this,
      p = g.p;
    g.pay(
      -L.reduce((a, f) => a + f.c, L.guest ? L.guest.c : 0),
      L.length > 1 || L.guest ? "Street food" : L[0].n.split(",")[0],
    );
    g.today.did("food");
    p.yaw = s.ry + Math.PI;
    p.sp = 0;
    p.pose = "stand";
    this.meal = { L: [...L], s };
    g.talk.vendor = s.ob;
    if (L.guest) g.palEat(L.guest, L.guest.id !== "chiya", s);
    this.next();
    g.camYaw = p.yaw + 2.3;
    g.camPitch = 0.1;
  }
  stop() {
    const e = this.meal;
    if (!e) return;
    e.M?.end(1);
    this.meal = null;
    this.g.p.pose = null;
    this.g.talk.vendor = null;
  }
  next() {
    const { g } = this,
      p = g.p,
      e = this.meal,
      f = (e.f = e.L.shift()),
      pl = g.places.plate(
        f.id,
        {
          mesh: (geo, m, o) => {
            const q = new THREE.Mesh(geo, m);
            q.castShadow = true;
            o.to.add(q);
            return q;
          },
          in: p.mesh,
        },
        0,
        0,
        0,
      ),
      k = 1 / p.mesh.scale.y;
    pl.position.set(0.03 * k, 1.14 * k, 0.34 * k);
    pl.scale.setScalar(k * 0.9);
    e.pl = pl;
    e.hp = p.hp;
    e.asked = 0;
    e.M = new Meal(p.mesh, f.id, pl, [0.03, 1.155, 0.34], { hold: f.id !== "chiya" });
    const T = g.talk;
    T.line(e.s.ob, TALKL.w_here, "w_here");
    g.ui.say(T.who(e.s.ob), ...TALKL.w_here);
    audio.play("coin");
  }
  prompt() {
    const s = this.near();
    return s ? `Order at the ${KINDS[s.k].v}` : "";
  }
  use() {
    const s = this.near(),
      { g } = this;
    if (!s) return false;
    if (g.stars()) {
      g.ui.toast("“Not now, the police are looking at us!”");
      return true;
    }
    const T = g.talk,
      m = s.people[0][0],
      o = (s.ob ||= {
        role: "vendor",
        sp: 1,
        q: s,
        m,
        get x() {
          return s.vx;
        },
        get z() {
          return s.vz;
        },
        y: s.G.position.y,
        get yaw() {
          return s.vy || 0;
        },
        set yaw(v) {
          s.vy = v;
        },
      });
    {
      const v = m.getWorldPosition(new THREE.Vector3());
      s.vx = v.x;
      s.vz = v.z;
      o.y = v.y;
    }
    o.menu = KINDS[s.k].menu.map(F).map((f) => ({ ...f, c: Math.round(f.p * 0.75) }));
    o.seat = (L) => this.serve(s, L);
    T.start(o);
    return true;
  }
  step(dt) {
    const { g } = this,
      p = g.p;
    this.t = (this.t || 0) + dt;
    if (!(g.tick % 20)) {
      let v = 0;
      if (!g.places.room)
        for (const q of this.list) if (q.G && (q.k === "momo" || q.k === "sekuwa")) v = Math.max(v, 1 - g.dist(q) / 14);
      audio.fry(v);
    }
    for (const s of this.list) {
      const d = g.dist(s);
      if (s.wait) {
        if (d < 420 && !(g.tick % 20)) this.pitch(s);
        continue;
      }
      if (d < 150 && !s.G) {
        this.build(s);
        break;
      }
      if (!s.G) continue;
      s.G.visible = d < 190;
      if (d > 70) continue;
      s.sign.emissiveIntensity = 0.08 + night.value * power.value * 0.7;
      s.people.forEach(([m, st, o], i) => {
        const t = this.t + o,
          me = !i && s.ob,
          tk = me && s.ob.speak > 0.1 ? t : 0,
          q = s.meals?.[i];
        if (q) q.step(dt);
        posePerson(
          m,
          st === "sit" ? "sit" : "idle",
          t,
          0,
          q ? { dine: q } : me && s.ob.talk ? { talk: tk } : { work: st === "work" ? t : t * 0.6 },
        );
        if (me) {
          if (s.ry0 === undefined) s.ry0 = m.rotation.y;
          m.rotation.y = s.ob.talk ? Math.atan2(g.p.x - s.vx, g.p.z - s.vz) - s.G.rotation.y : s.ry0;
        }
        if (st === "sit") m.position.y = -0.12;
      });
      for (const [q, x, y, o, k] of s.puffs) {
        const f = (this.t * 0.4 + o) % 1;
        q.position.set(x + Math.sin(this.t + o * 9) * 0.06 + f * 0.15, y + f * 0.85 * k, 0);
        q.scale.setScalar((0.14 + f * 0.5) * k);
        q.material.opacity = 0.5 * (1 - f) * Math.min(1, f * 6);
      }
    }
    SX.bulb.color.setScalar(0.35 + night.value * power.value * 1.1);
    const e = this.meal;
    if (e) {
      const M = e.M,
        done = M.step(dt, p.speak > 0),
        k = clamp(1 - (M.left - M.u) / M.n, 0, 1);
      p.hp = Math.min(100, Math.max(p.hp, e.hp + e.f.hp * k));
      if (e.f.stam || e.f.power) p.stam = Math.max(p.stam, 100 * k);
      const stop = p.mode === "dead" || p.down || (g.input.keys.Space && !g.talk.o);
      if (done || stop) {
        M.end(1);
        if (e.f.power) p.power = e.f.power;
        if (done) {
          g.places.ate = e.f.id;
          g.places.ateAt = "stall" + this.list.indexOf(e.s);
        }
        if (done && e.L.length) this.next();
        else {
          this.meal = null;
          p.pose = null;
          g.talk.vendor = null;
          const T = g.talk;
          if (!T.o && p.mode !== "dead") {
            T.line(e.s.ob, TALKL.w_ty, "w_ty");
            g.ui.say(T.who(e.s.ob), ...TALKL.w_ty);
          }
        }
      }
    }
  }
}
const SX = {
  green2: std(0x1d7a4f, 0.6),
  gold2: std(0xd19a2a, 0.6),
  laph: std(0xe9d9a0, 0.3),
  ember: new THREE.MeshBasicMaterial({ color: 0xff5a1c }),
  bulb: new THREE.MeshBasicMaterial({ color: 0xfff0c0 }),
  tentR: std(0xc62828, 0.9),
  tentW: std(0xf4efe4, 0.9),
  tentG: std(0x2e8b57, 0.9),
  tentY: std(0xf0b429, 0.9),
  tentB: std(0x2a62b8, 0.9),
};
