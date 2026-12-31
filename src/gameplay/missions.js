// Jobs and landmarks. Coordinates are real places converted from lat/lon with the projection in docs/map-format.md (x east, z south).
import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { Ghost } from "./ghost.js";
import { MORE } from "./moreJobs.js";
import { PLACES } from "./nationalPark.js";
import { JOBS } from "./parkJobs.js";
import { clamp, hyp } from "../world/world.js";

const GHOSTS = new Set(["gp", "momo", "slalom"]), // the way is the same every time, so your best run can race you
  secs = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** One of these after a job you had not passed before. */
export const REWARDS = [
  { n: "More money", icon: "cash", sub: "40% on top, now", take: (m, d) => m.g.pay(Math.round(d.pay * 0.4), "Bonus") },
  {
    n: "More time",
    icon: "clock",
    sub: "30 seconds more in your next job against the clock",
    take: (m) => (m.spare = 30),
  },
  {
    n: "Double or nothing",
    icon: "dice",
    sub: "Your next job pays double, but only at the first try",
    take: (m) => (m.double = 2),
  },
  {
    n: "Good luck",
    icon: "star",
    sub: "The next surprise in the street pays double",
    take: (m) => (m.g.events.luck = 2),
  },
];

export const LANDMARKS = [
  ["Narayani Bridge", -560, -1105, "The 1981 bridge to Gaindakot, about 420 m long."],
  ["Pulchowk", -462, -992, "Where Narayanghat meets the bridge."],
  ["Narayani River Park", -358, -1294, "The riverside promenade."],
  ["Narayani Buddha Statue", -222, -1365, "Golden Lord Buddha on Lokman Chautari overlooking the Narayani."],
  ["Harihar Temple", -141, -1289, "Temple near the river."],
  ["Ganeshsthan Mandir", 1717, -1984, "Two-roofed Ganesh temple in a green park."],
  ["Lions Chowk", -60, -423, "Busy junction on the six-lane road."],
  ["KL Mall", -120, -424, "Shopping in central Narayanghat."],
  ["CG Landmark", 276, 103, "Shopping mall and hotel on the highway, behind the big arch."],
  ["Bhat-Bhateni", 138, -98, "The blue glass supermarket."],
  ["Birendra Multiple Campus", 463, 10, "The big public campus."],
  ["Chaubiskothi", 389, 706, "The rhino tower with its fountain and four arches. Real rhinos walk past at night."],
  ["Bharatpur Airport", 333, 1060, "Runway beside the highway."],
  ["Bharatpur Hospital", 1032, 698, "You wake up here a lot."],
  ["College of Medical Sciences", 956, 519, "Teaching hospital."],
  ["Hakim Chowk", 897, 1906, "Southern hub of ward 10."],
  ["Central Bus Terminal", 1189, 2165, "Night buses to everywhere."],
  ["BP Koirala Cancer Hospital", -982, 2540, "National cancer hospital."],
  ["Pokhara Bus Park", 557, -1641, "North end of town."],
  ...PLACES,
];
const L = Object.fromEntries(LANDMARKS.map((l) => [l[0], [l[1], l[2]]]));
export class Missions {
  constructor(g, ui, save) {
    Object.assign(this, { g, ui, done: new Set(save.done || []), found: new Set(save.found || []), cur: null });
    this.best = save.best || {}; // of the races: time and way
    this.fails = {};
    this.spare = 0; // seconds won for the next job against the clock
    this.double = 1;
    const { w } = g;
    this.snap = ([x, z], k = 4) => {
      const q = w.nearestRoad(x, z, k, 2);
      return q ? [q.x, q.z] : [x, z];
    };
    this.defs = [
      {
        id: "momo",
        n: "Momo Express",
        at: [-497, -1052],
        pay: 12000,
        d: "Hot momo from the bridge cafe, three drops, no spills.",
        run: function* (m) {
          yield { t: "Get a vehicle", need: () => g.p.mode === "veh" || g.p.mount };
          for (const [n, s] of [
            ["KL Mall", 75],
            ["Birendra Multiple Campus", 75],
            ["College of Medical Sciences", 80],
          ]) {
            yield { t: `Deliver momo to ${n}`, at: L[n], time: s, r: 11 };
            audio.play("coin");
          }
        },
      },
      {
        id: "taxi",
        n: "Flight to Kathmandu",
        at: [-150, -1262],
        pay: 15000,
        d: "A passenger at Harihar Temple is late for the plane.",
        run: function* (m) {
          const c = g.addPed(-146, -1270, 1);
          c.stay = 1;
          c.quest = 1;
          m.clean = () => {
            c.quest = 0;
            c.follow = 0;
            c.stay = 0;
          };
          yield {
            t: "Bring a car, not a bike, to the passenger",
            at: L["Harihar Temple"],
            r: 14,
            need: () => g.p.mode === "veh" && !g.p.veh.s.two,
            slow: 1,
          };
          c.m.visible = false;
          c.stay = 1;
          yield {
            t: "Drive to Bharatpur Airport",
            at: L["Bharatpur Airport"],
            time: 210,
            r: 26,
            need: () => g.p.mode === "veh",
            slow: 1,
          };
          c.x = g.p.x + 2.5;
          c.z = g.p.z;
          c.y = g.p.y;
          c.m.visible = true;
          c.stay = 0;
          c.fear = 0;
          c.ri = undefined;
        },
      },
      {
        id: "rhino",
        n: "Rhino at Chaubiskothi",
        at: [425, 740],
        pay: 40000,
        d: "It has happened for real. Get the rhino out of traffic and back to the trees.",
        run: function* (m) {
          const q = m.snap([446, 838], 2),
            a = g.addAnimal("rhino", 0, 0);
          Object.assign(a, { x: q[0], z: q[1], hx: q[0], hz: q[1], y: w.height(...q), quest: 1 });
          m.clean = () => {
            a.quest = 0;
            a.hx = -60;
            a.hz = 400;
          };
          g.p.darts = Math.max(g.p.darts, 6);
          const F = () => a.dead && "The rhino died.";
          yield {
            t: "Dart the rhino (press 3, aim, click), then climb on with E",
            get at() {
              return [a.x, a.z];
            },
            need: () => g.p.mount === a,
            r: 999,
            fail: F,
          };
          yield {
            t: "Ride it to the forest behind the airport road",
            at: [20, 470],
            r: 45,
            need: () => hyp(a.x - 20, a.z - 470) < 50,
            fail: F,
          };
          a.ridden && g.dismount();
          a.calm = 40;
        },
      },
      {
        id: "gp",
        n: "Six-Lane Grand Prix",
        at: (m) => [-420, -905],
        pay: 35000,
        d: "Pulchowk to Hakim Chowk on the new six-lane road, against the clock.",
        run: function* (m) {
          yield { t: "Get something fast", need: () => g.p.mode === "veh" };
          const P = w.route(-420, -905, 847, 1958);
          let d = 0,
            c = [];
          for (let i = 2; i < P.length; i += 2) {
            d += hyp(P[i] - P[i - 2], P[i + 1] - P[i - 1]);
            if (d > 430) {
              c.push([P[i], P[i + 1]]);
              d = 0;
            }
          }
          c.push(L["Hakim Chowk"]);
          m.pool = 30;
          for (let i = 0; i < c.length; i++)
            yield { t: `Checkpoint ${i + 1} of ${c.length}`, at: c[i], r: 17, add: 24, need: () => g.p.mode === "veh" };
        },
      },
      {
        id: "tiger",
        n: "Stripes",
        at: [-1010, -505],
        pay: 50000,
        d: "Tigers live in the riverside forest. Someone bet you cannot ride one.",
        run: function* (m) {
          yield { t: "Go into the riverside forest", at: [-1700, -260], r: 170 };
          let T = 0;
          yield {
            t: "Dart a tiger and climb on",
            at: [-1780, -230],
            r: 9999,
            need: () => g.p.mount?.k === "tiger",
          };
          yield {
            t: "Stay on for 40 seconds. Attacking keeps it calm.",
            need: (dt) => (T += dt) > 40,
            prog: () => T / 40,
            fail: () => g.p.mount?.k !== "tiger" && "You came off the tiger.",
          };
        },
      },
      {
        id: "bus",
        n: "Night Bus",
        at: [1160, 2110],
        pay: 30000,
        d: "Drive the night bus right across town. The passengers are asleep; keep it in one piece.",
        run: function* (m) {
          const q = m.snap([1150, 2100], 3),
            r = w.nearestRoad(...q, 3),
            v = g.addVehicle("bus", q[0], q[1], Math.atan2(r.dx, r.dz), null);
          v.keep = 1;
          const F = () => (v.dead || v.sunk) && "The bus is wrecked.";
          yield {
            t: "Get in the bus",
            get at() {
              return [v.x, v.z];
            },
            r: 999,
            need: () => g.p.veh === v,
            fail: F,
          };
          yield {
            t: "Drive to Pokhara Bus Park",
            at: L["Pokhara Bus Park"],
            r: 28,
            time: 380,
            need: () => g.p.veh === v,
            fail: F,
            slow: 1,
          };
        },
      },
      {
        id: "heat",
        n: "Most Wanted",
        at: [40, -640],
        pay: 25000,
        d: "Get three stars, then make them disappear.",
        run: function* () {
          yield { t: "Get a 3-star wanted level", need: () => g.stars() >= 3 };
          yield { t: "Lose the police", need: () => g.stars() === 0 && g.p.mode !== "dead" };
        },
      },
      {
        id: "taste",
        n: "Taste of Narayanghat",
        at: [-330, -800],
        pay: 20000,
        d: "A food writer wants a report. Eat at three different places, restaurants or street carts.",
        run: function* () {
          const S = new Set(),
            P = g.places;
          P.ate = null;
          yield {
            t: "Eat at 3 different places: yellow F, or orange dots for street carts",
            need: () => {
              if (P.ate) {
                S.add(P.ateAt);
                P.ate = null;
              }
              return S.size > 2;
            },
            prog: () => S.size / 3,
          };
        },
      },
      {
        id: "wheels",
        n: "New Wheels",
        at: [160, -240],
        pay: 60000,
        d: "Buy any vehicle in a showroom and take it home. The dealer pays cash back.",
        run: function* () {
          const n = g.places.bought || 0,
            H = g.home.spot();
          yield { t: "Buy a vehicle. Blue S on the map marks showrooms", need: () => (g.places.bought || 0) > n };
          yield {
            t: "Drive it to the green ring at your house",
            at: [H.x, H.z],
            r: 4,
            need: () => g.p.mode === "veh" && g.p.veh.home,
            slow: 1,
          };
        },
      },
      {
        id: "golden",
        n: "Golden Hour",
        at: [30, -1010],
        pay: 28000,
        d: "There has been a crash. The ambulance is stuck in traffic, and you are not.",
        run: function* (m) {
          const q = m.snap([-40, -1100], 4),
            o = { x: q[0] + 3, z: q[1] + 1 };
          w.push(o, 0.6, w.height(o.x, o.z));
          const c = g.addPed(o.x, o.z, 1);
          c.quest = 1;
          c.sleep = 9e9;
          const wreck = g.addVehicle("scooter", o.x + 1.6, o.z + 1.2, 1.1);
          m.clean = () => {
            c.quest = 0;
            c.sleep = 0;
            c.ttl = -1;
            wreck.kill = 1;
          };
          yield {
            t: "Get to the crash with a car, not a bike",
            at: [o.x, o.z],
            r: 11,
            time: 110,
            need: () => g.p.mode === "veh" && !g.p.veh.s.two,
            slow: 1,
          };
          c.x = 9e3;
          yield {
            t: "Rush them to Bharatpur Hospital",
            at: L["Bharatpur Hospital"],
            r: 30,
            time: 150,
            need: () => g.p.mode === "veh",
            slow: 1,
          };
        },
      },
      {
        id: "runway",
        n: "Cow on the Runway",
        at: [395, 1010],
        pay: 22000,
        d: "The Kathmandu flight lands in two minutes. There is a cow on the runway.",
        run: function* (m) {
          const Q = w.W.airport.find((a) => a[0] === "runway" && !a[1])?.[2] || [333, -1300, 400, -1500],
            e = Q.length,
            x = (Q[0] + Q[e - 2]) / 2,
            z = -(Q[1] + Q[e - 1]) / 2,
            a = g.addAnimal("cow", x, z),
            dx = Q[e - 2] - Q[0],
            dz = -(Q[e - 1] - Q[1]),
            l = hyp(dx, dz),
            off = () => Math.abs((a.x - x) * dz - (a.z - z) * dx) / l,
            F = () => a.dead && "The cow died.";
          Object.assign(a, { x, z, hx: x, hz: z, y: w.height(x, z), quest: 1 });
          m.clean = () => {
            a.quest = 0;
          };
          yield {
            t: "Climb on the cow (E)",
            get at() {
              return [a.x, a.z];
            },
            r: 999,
            time: 130,
            need: () => g.p.mount === a,
            fail: F,
          };
          yield {
            t: "Ride it well clear of the runway",
            time: 75,
            need: () => off() > 60,
            fail: F,
            prog: () => clamp(off() / 60, 0, 1),
          };
          g.ui.toast("The plane touches down. The tower owes you one.");
        },
      },
      {
        id: "groom",
        n: "The Groom Rides In",
        at: [-880, -1130],
        pay: 32000,
        d: "He promised her family an elephant. Deliver one to the wedding.",
        run: function* () {
          const a = g.animals.find((a) => a.k === "elephant" && !a.dead) || g.addAnimal("elephant", -880, -1100),
            F = () => a.dead && "The elephant died.";
          yield {
            t: "Find the elephant and climb on",
            get at() {
              return [a.x, a.z];
            },
            r: 9999,
            need: () => g.p.mount === a,
            fail: F,
          };
          const T = venue([a.x, a.z]);
          yield {
            t: `Ride to the wedding at ${T[0]}`,
            at: [T[1], T[2]],
            r: 26,
            time: 420,
            need: () => g.p.mount === a,
            fail: F,
          };
          audio.play("elephant", 1);
          g.ui.toast("The band goes silent. Then everybody screams with joy.");
        },
      },
      {
        id: "poach",
        n: "Shadows in the Sal Trees",
        at: [-560, -330],
        pay: 55000,
        d: "Poachers were seen in the riverside forest. Stop them before they reach the rhinos.",
        run: function* (m) {
          const F = [];
          yield { t: "Go into the riverside forest", at: [-1690, -250], r: 85 };
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * 6.28,
              o = g.addPed(
                g.p.x + Math.cos(a) * 26,
                g.p.z + Math.sin(a) * 26,
                1,
                ["m_jacket", "m_check", "m_tank", "m_young"][i & 3],
              );
            Object.assign(o, { foe: 1, quest: 1, hp: 68 });
            F.push(o);
          }
          m.clean = () => {
            for (const o of F) {
              o.foe = 0;
              o.quest = 0;
              o.fear = 9;
            }
          };
          g.ui.toast("Poachers! They have seen you.");
          yield {
            t: "Knock out all four poachers",
            need: () => F.every((o) => o.dead || o.sleep > 0),
            prog: () => F.filter((o) => o.dead || o.sleep > 0).length / 4,
          };
        },
      },
      {
        id: "puppy",
        n: "The Puppy in the Canal",
        at: [-340, 40],
        pay: 15000,
        d: "The neighbour's puppy ran off and slipped into the town canal. Can you swim?",
        run: function* (m) {
          let b = null;
          for (let e = 0; e < 140 && !b; e += 1.5)
            for (let q = 0; q < 24 && !b; q++) {
              const x = -364 + Math.cos(q * 0.262) * e,
                z = 68 + Math.sin(q * 0.262) * e,
                k = w.canalAt(x, z);
              if (k && k.o.canal && k.d < 0.8) b = { x, z };
            }
          const a = g.addAnimal("dog", b.x, b.z);
          Object.assign(a, { x: b.x, z: b.z, hx: b.x, hz: b.z, quest: 1, float: 1 });
          m.clean = () => {
            a.quest = a.float = a.carry = 0;
          };
          yield {
            t: "Jump in and reach the puppy",
            get at() {
              return [a.x, a.z];
            },
            r: 2.2,
            time: 150,
            need: () => g.p.mode === "foot",
          };
          a.float = 0;
          a.carry = 1;
          g.ui.toast("Got it. It is soaked, and very happy.");
          const H = g.home.at(1.5, 7);
          yield { t: "Bring the puppy to your front door", at: [H.x, H.z], r: 5, time: 480 };
          a.x = H.x;
          a.z = H.z;
          a.y = g.p.y;
        },
      },
    ];
    const venue = (c) =>
      LANDMARKS.filter(
        (l) =>
          Math.abs(l[1]) < 2100 &&
          Math.abs(l[2]) < 2600 &&
          hyp(l[1] - c[0], l[2] - c[1]) > 500 &&
          l[0] !== "Narayani Bridge",
      ).sort((a, b) => hyp(a[1] - c[0], a[2] - c[1]) - hyp(b[1] - c[0], b[2] - c[1]))[2];

    this.defs.push(...JOBS(g, w, this), ...MORE(g, w, L));
    if (this.done.has("convoy")) {
      g.p.rifle = 1;
      g.p.rounds = 24;
    }
    if (g.home) this.defs.push(g.papers.job());
    for (const d of this.defs) {
      if (d.raw) continue;
      if (typeof d.at === "function") d.at = d.at();
      d.at = this.snap(d.at);
      const q = w.nearestRoad(...d.at, 4);
      if (q) d.at = [q.x + q.dz * (q.r.w / 2 + 1), q.z - q.dx * (q.r.w / 2 + 1)];
      const o = { x: d.at[0], z: d.at[1] };
      w.push(o, 0.8, w.height(o.x, o.z));
      d.at = [o.x, o.z];
    }
    const mk = (c, r, h) => {
      const g_ = new THREE.CylinderGeometry(r, r, h, 28, 1, true);
      g_.translate(0, h / 2, 0);
      const m = new THREE.Mesh(
        g_,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: { c: { value: new THREE.Color(c) } },
          vertexShader:
            "varying float h; void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader:
            "varying float h; uniform vec3 c; void main(){gl_FragColor=vec4(c*1.15,(pow(1.-h,5.)*.5+smoothstep(.03,.0,h)*.5));}",
        }),
      );
      g.scene.add(m);
      return m;
    };
    this.goal = mk(0xffc21a, 1, 1);
    this.goal.visible = false;
    for (const d of this.defs) {
      d.mesh = mk(0xff7a1a, 1.3, 2.4);
      d.mesh.position.set(d.at[0], 0, d.at[1]);
    }
  }
  snapHere() {
    return [this.g.p.x, this.g.p.z];
  }
  start(d) {
    this.cur = d;
    this.again = null;
    this.T = 0;
    this.help = 1 + 0.15 * Math.min(3, this.fails[d.id] || 0); // it gets a little easier when it does not work out
    this.pool = 0;
    this.clean = null;
    this.gen = d.run(this);
    this.ui.toast(`${d.n}. ${d.d}`);
    audio.play("coin");
    this.next();
  }
  next() {
    const r = this.gen.next();
    if (r.done) return this.finish();
    this.s = r.value;
    this.left = this.s.time * this.help;
    if (this.s.add) this.pool += this.s.add * this.help;
    if (this.spare && (this.s.time || this.s.add)) {
      this.s.time ? (this.left += this.spare) : (this.pool += this.spare);
      this.ui.toast(`${this.spare} seconds more, as you wished.`);
      this.spare = 0;
    }
    if (GHOSTS.has(this.cur.id) && (this.s.time || this.s.add))
      this.ghost ||= new Ghost(this.g, this.best[this.cur.id]);
    this.routeT = 0;
  }
  finish() {
    const d = this.cur;
    this.clean?.();
    this.cur = this.s = null;
    const first = !this.done.has(d.id);
    this.done.add(d.id);
    this.fails[d.id] = 0;
    this.g.pay(d.pay * this.double, this.double > 1 ? `${d.n}, double` : d.n);
    this.double = 1;
    this.g.today.did("job");
    this.ui.big("PASSED", this.time(d));
    audio.sting(true);
    setTimeout(() => this.g.talk?.line(null, "win"), 1500);
    setTimeout(() => this.ui.big(""), 2800);
    if (first && !this.ui.instant) setTimeout(() => this.reward(d), 3000);
    this.ui.save?.();
  }
  // how long it took, against your best
  time(d) {
    const { ghost } = this;
    if (!ghost) return d.n;
    const was = this.best[d.id]?.t;
    this.best[d.id] = ghost.end();
    this.ghost = null;
    return `${d.n}  ${secs(ghost.t)}  ${!was ? "" : ghost.t < was ? `New best, ${(was - ghost.t).toFixed(1)} s faster` : `Best ${secs(was)}`}`;
  }
  reward(d) {
    const { g } = this,
      L = [...REWARDS].sort(() => Math.random() - 0.5).slice(0, 3);
    if (this.cur || g.p.mode === "dead" || g.talk.o || g.phone.on) return L[0].take(this, d);
    this.ui.menu("Pick one", `${d.n} is done for the first time. Choose your bonus.`, L, (i) => L[i].take(this, d));
  }
  // so close: what was missing
  missing() {
    const { s, g } = this,
      done = s?.prog?.();
    if (done > 0.5) return ` You were ${Math.floor(done * 100)}% there.`;
    const d = s?.at && hyp(g.p.x - s.at[0], g.p.z - s.at[1]);
    return d && d < 250 ? ` Only ${Math.ceil(d)} m to go!` : "";
  }
  /** Straight back to the start of the job, with the same vehicle. */
  retry() {
    const { g, ui } = this,
      { d, v } = this.again,
      { p } = g;
    this.again = null;
    const go = async () => {
      try {
        const [x, z] = d.at;
        await g.w.ensure(x, z);
        if (p.veh) g.exit();
        if (p.mount) g.dismount();
        Object.assign(p, { x, z, y: g.w.surface(x, z), vy: 0, kx: 0, kz: 0, hp: Math.max(p.hp, 60) });
        g.nr = null;
        const q = v && !v.s.boat && g.w.nearestRoad(x, z, 4);
        if (q && !v.sunk) {
          if (v.dead) g.enter(g.addVehicle(v.k, q.x, q.z, Math.atan2(q.dx, q.dz), undefined, v.sd));
          else {
            Object.assign(v, {
              x: q.x,
              z: q.z,
              y: g.w.surface(q.x, q.z),
              yaw: Math.atan2(q.dx, q.dz),
              v: 0,
              kx: 0,
              kz: 0,
            });
            v.hp = Math.max(v.hp, v.s.hp * 0.6);
            g.enter(v);
          }
        }
        d.in = 1;
        this.start(d);
      } finally {
        ui.fade(false);
      }
    };
    ui.fade(true);
    return ui.instant ? go() : new Promise((r) => setTimeout(() => r(go()), 350));
  }
  fail(why) {
    if (!this.cur) return;
    this.clean?.();
    const d = this.cur,
      so = this.missing();
    this.ghost?.end();
    this.ghost = null;
    this.cur = this.s = null;
    this.double = 1;
    this.fails[d.id] = (this.fails[d.id] || 0) + 1;
    this.again = { d, v: this.v, t: 14 };
    this.ui.toast(`${d.n} failed. ${why}${so}`);
    audio.play("bad");
  }
  update(dt) {
    const g = this.g,
      p = g.p;
    if (this.again && p.mode !== "dead" && (this.again.t -= dt) <= 0) this.again = null;
    if (this.cur) {
      this.v = p.veh || (this.T ? this.v : null);
      this.T += dt;
      this.ghost?.step(dt);
    }
    for (const d of this.defs) {
      const near = hyp(p.x - d.at[0], p.z - d.at[1]) < 500;
      d.mesh.visible = !this.cur && near;
      if (!near) continue;
      if (!d.set && g.w.ready(...d.at)) {
        d.set = 1;
        const o = { x: d.at[0], z: d.at[1] };
        for (let k = 0; k < 3; k++) {
          g.w.push(o, 1, g.w.height(o.x, o.z));
          g.w.pushPosts(o, 1);
        }
        d.at = [o.x, o.z];
        d.mesh.position.set(o.x, g.w.height(o.x, o.z), o.z);
      }
      d.mesh.rotation.y += dt;
      if (
        !this.cur &&
        p.mode === "foot" &&
        !p.mount &&
        hyp(p.x - d.at[0], p.z - d.at[1]) < 1.7 &&
        Math.abs(p.y - g.w.height(...d.at)) < 2
      ) {
        if (!d.in) {
          d.in = 1;
          this.start(d);
        }
      } else if (hyp(p.x - d.at[0], p.z - d.at[1]) > 5) d.in = 0;
    }
    for (const l of LANDMARKS)
      if (!this.found.has(l[0]) && hyp(p.x - l[1], p.z - l[2]) < 42) {
        this.found.add(l[0]);
        g.pay(2000, l[0]);
        g.today.did("place");
        this.ui.toast(`Found ${l[0]} (${this.found.size}/${LANDMARKS.length}). ${l[3]}`);
        this.ui.save?.();
      }
    const s = this.s;
    this.goal.visible = !!(s?.at && s.r < 900);
    if (!s) return;
    if (p.mode === "dead") return this.fail("You were taken out.");
    const f = s.fail?.();
    if (f) return this.fail(f);
    if (s.time) {
      this.left -= dt;
      if (this.left <= 0) return this.fail("Out of time.");
    }
    if (s.add) {
      this.pool -= dt;
      if (this.pool <= 0) return this.fail("Out of time.");
    }
    if (this.goal.visible) {
      const r = Math.min(s.r * 0.6, 14);
      this.goal.position.set(s.at[0], g.w.height(...s.at) - 0.3, s.at[1]);
      this.goal.scale.set(r, 5, r);
    }
    const near = s.far || !s.at || hyp(p.x - s.at[0], p.z - s.at[1]) < s.r;
    if (near && (!s.need || s.need(dt)) && (!s.slow || p.sp < 4)) this.next();
  }
  hud() {
    const s = this.s;
    if (!s) return null;
    const t = s.time ? this.left : s.add ? this.pool : null;
    return { n: this.cur.n, t: s.live || s.t, time: t, prog: s.prog?.() };
  }
  target() {
    return this.s?.at || null;
  }
}
