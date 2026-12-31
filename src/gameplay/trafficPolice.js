// The traffic police: officers at the main junctions of the highways, by day. What they do not see costs nothing, and away
// from the highways nobody minds. They whistle, walk up to your window and fine you; who drives on gets the fine by phone.
// Stars come only when you drive off from an officer at your window.
import { audio } from "../audio/audio.js";
import { LANDMARKS } from "./missions.js";
import { MORE_PLACES } from "../world/morePlaces.js";
import { openLand } from "./player.js";
import { posePerson } from "../people/poses.js";
import { L } from "../people/lines.js";
import { CHOWK, signal } from "../world/landmarkSites.js";
import { clamp, hyp } from "../world/world.js";

const R = Math.random,
  SEES = 55, // metres
  WALKS = 60, // metres that an officer walks to your car
  ENOUGH = 2.5, // so much recklessness until they act
  PEACE = 90, // seconds before they stop you again
  MAIN = [
    "Pulchowk",
    "Shahid Chowk",
    "Lions Chowk",
    "CG Landmark",
    "Chaubiskothi",
    "Hakim Chowk",
    "Tandi Chowk",
    "Sauraha Chowk, Tandi",
  ],
  RING = [380.4, 716.6]; // on the paving around the rhino tower

// the fine in rupees; what they say is in lines.js
export const FAULTS = {
  fast: { fine: 1500, says: (s) => "tp_fast" + s.limit },
  wrong: { fine: 1000, says: () => "tp_wrong" },
  red: { fine: 1500, says: () => "tp_red" },
  crash: { fine: 2500, says: () => "tp_crash" },
};

export class TrafficPolice {
  constructor(g) {
    this.g = g;
    this.times = 0; // how often you were stopped
    this.quiet = 0;
    this.calm();
    const all = [...LANDMARKS, ...MORE_PLACES, ...g.w.places.map((q) => [q.name, q.x, q.z])];
    this.posts = MAIN.map((name) => all.find((l) => l[0] === name))
      .filter(Boolean)
      .map(([name, x, z]) => ({ name, x, z, at: name === "Chaubiskothi" ? [...RING, 0, "traffic"] : null }));
  }
  calm() {
    this.sum = { fast: 0, wrong: 0, red: 0, crash: 0 };
  }

  // ---------- officers at the junctions ----------
  staff() {
    const { g } = this,
      day = g.time > 6 && g.time < 21;
    for (const P of this.posts) {
      if (P.o && !g.peds.includes(P.o)) {
        if (g.dist(P) < 130) P.empty = g.t + 900; // shot, or after you with the others: nobody takes over at once
        P.o = null;
      }
      if (P.o?.post && P.at[0] === RING[0]) P.o.post[2] = signal(0) === 0 ? Math.PI / 2 : 0;
      if (P.o || !day || g.t < (P.empty || 0) || g.dist(P) > 100 || !g.w.ready(P.x, P.z)) continue;
      if (!P.at) {
        const q = g.w.nearestRoad(P.x, P.z, 0);
        for (const s of q ? [1, -1] : []) {
          const f = q.r.w / 2 + 0.7,
            x = q.x - q.dz * s * f,
            z = q.z + q.dx * s * f;
          if (openLand(g.w, x, z) && !g.w.canalAt(x, z, 1)) P.at = [x, z, Math.atan2(q.dz * s, -q.dx * s), "traffic"];
        }
        if (!P.at) {
          this.posts.splice(this.posts.indexOf(P), 1);
          return;
        }
      }
      if (g.inView({ x: P.at[0], z: P.at[1] })) continue;
      P.o = this.officer(P.at[0], P.at[1]);
      P.o.post = P.at;
      P.o.yaw = P.at[2];
    }
  }
  officer(x, z) {
    const o = this.g.addPed(x, z, 1, R() < 0.3 ? "traffic_f" : "traffic");
    o.cop = 1;
    o.hp = 90;
    return o;
  }

  /** One arm out, the other one waves the cars on. After posePerson. */
  signal({ m }) {
    const { aL, fL, aR, fR } = m.userData.B;
    aL.rotation.set(0, 0, 1.5);
    fL.rotation.set(-0.06, 0, 0);
    aR.rotation.set(-1.35, 0, -0.25);
    fR.rotation.set(-1.2 - Math.sin(this.g.t * 5) * 0.25, 0, 0);
  }

  // ---------- what you do wrong ----------
  watch(v, dt) {
    const { g, sum } = this,
      { w } = g,
      kmh = Math.abs(v.v) * 3.6,
      q = w.nearestRoad(v.x, v.z, 0),
      main = !!q && q.d < q.r.w / 2 + 3, // on a highway
      S = Math.sin(v.yaw),
      C = Math.cos(v.yaw),
      town = w.wardAt(v.x, v.z) || w.townAt(v.x, v.z);
    for (const k in sum) sum[k] = Math.max(0, sum[k] - dt * 0.3);
    this.limit = town ? 60 : 80;
    this.over = main && kmh > this.limit + 15;
    if (this.over) {
      sum.fast += (dt * (kmh - this.limit)) / 25;
      this.kmh = Math.max(kmh, sum.fast > 0.5 ? this.kmh || 0 : 0);
    }
    if (main && q.r.one && q.d < q.r.w / 2 && kmh > 15 && (q.dx * S + q.dz * C) * q.r.one * Math.sign(v.v) < -0.75)
      sum.wrong += dt * 1.2;
    const lost = (this.car === v ? this.hp : v.hp) - v.hp;
    this.car = v;
    this.hp = v.hp;
    if (main && lost > 3) sum.crash += clamp(lost / 6, 1, 3);
    const dx = CHOWK.x - v.x,
      dz = CHOWK.z - v.z,
      line = hyp(dx, dz) - 28;
    if (this.line > 0 && line <= 0 && kmh > 12 && signal(Math.abs(dx) > Math.abs(dz) ? 1 : 0) === 2) sum.red += 3;
    this.line = line;
    const by = g.peds.find((o) => o.cop && !o.dead && !(o.sleep > 0) && g.dist(o) < SEES);
    if (!by)
      this.calm(); // nobody saw it
    else if (this.quiet <= 0 && sum.fast + sum.wrong + sum.red + sum.crash >= ENOUGH) this.flag(by);
  }

  // ---------- being stopped ----------
  flag(by) {
    const { g, sum } = this,
      why = Object.keys(sum).sort((a, b) => sum[b] - sum[a])[0];
    this.times++;
    this.stop = {
      why,
      by,
      limit: this.limit,
      kmh: Math.round(this.kmh || 0),
      fine: FAULTS[why].fine * Math.min(3, this.times),
      still: 0,
      run: 0,
    };
    this.calm();
    audio.play("whistle", 1);
    g.talk.shout(by, "cop5");
    g.ui.toast(
      `${why === "fast" ? `You were doing ${this.stop.kmh} where ${this.stop.limit} is allowed. ` : ""}The traffic police want to talk to you: stop at the side of the road.`,
    );
  }
  // you drove on: they have your number
  phone() {
    audio.say("m3", "tp_phone", 0.8, null, 0, 2);
    this.g.ui.say("Traffic Police, by phone", ...L.tp_phone, 6);
    this.pay();
    this.finish();
  }
  pay() {
    this.g.pay(-Math.min(this.stop.fine, this.g.p.money), "Traffic fine");
  }
  flee() {
    this.finish();
    this.g.ui.toast("You did not stop for the traffic police.");
    this.g.wanted(1);
  }
  finish() {
    const { officer } = this.stop;
    if (officer) {
      officer.duty = "back";
      officer.quest = 0;
    }
    this.stop = null;
    this.quiet = PEACE;
    this.calm();
  }
  pull(dt) {
    const { g, stop: s } = this,
      { p } = g,
      still = p.mode === "foot" || p.sp < 1.2;
    if (g.stars() || p.mode === "dead" || p.down || s.officer?.dead) return this.finish();
    if (s.officer) {
      if (g.dist(s.officer) > 16 && p.sp > 4) return this.flee();
      s.wait = (s.wait || 0) + dt;
      if (s.wait > 40 && !g.talk.o) this.phone();
      return;
    }
    if (!still) {
      s.still = 0;
      s.run += dt;
      if (s.run > 12 || g.dist(s.by) > 150) this.phone();
      return;
    }
    s.still += dt;
    if (!s.by.dead && g.dist(s.by) < WALKS) s.officer = s.by;
    if (s.officer) {
      s.officer.duty = "stop";
      s.officer.quest = 1;
      s.officer.post = null;
    } else if (s.still > 4) this.phone();
  }

  // an officer who walks to you or back again; stepPeds() calls this
  move(o, dt) {
    const { g } = this,
      { p } = g,
      v = p.veh,
      goes = o.duty === "stop";
    let to = p;
    if (!goes) to = { x: o.home[0], z: o.home[1] };
    else o.home ||= [o.x, o.z, o.yaw, "traffic"];
    const car = goes ? v : null,
      side = car && ((o.x - car.x) * Math.cos(car.yaw) - (o.z - car.z) * Math.sin(car.yaw) > 0 ? 1 : -1),
      f = car ? car.s.W / 2 + 0.65 : 0,
      x = car ? car.x + Math.cos(car.yaw) * side * f + Math.sin(car.yaw) * 0.3 : to.x,
      z = car ? car.z - Math.sin(car.yaw) * side * f + Math.cos(car.yaw) * 0.3 : to.z,
      d = hyp(x - o.x, z - o.z),
      near = d < (car || !goes ? 0.7 : 1.7),
      face = goes ? Math.atan2(p.x - o.x, p.z - o.z) : null;
    o.fear = 0;
    g.walker(o, dt, near ? 0 : Math.min(3, 0.7 + d), near ? face : g.around(o, Math.atan2(x - o.x, z - o.z)));
    posePerson(o.m, o.v > 0.15 ? "walk" : "idle", o.v > 0.15 ? o.walk : g.t, o.v, { call4help: goes && d > 7 });
    if (!near) return;
    if (goes) this.ask(o);
    else {
      o.duty = 0;
      o.post = o.home;
    }
  }
  ask(o) {
    const { g, stop: s } = this,
      T = g.talk;
    if (T.o || g.t < (s.again || 0)) return;
    s.again = g.t + 3; // when you just close the window they ask once more
    s.wait = 0;
    const fine = `रु ${s.fine.toLocaleString("en-IN")}`;
    T.open(o);
    T.they(FAULTS[s.why].says(s), () =>
      T.they("tp_" + s.fine, () =>
        T.menu([
          [
            "Pay the fine",
            () =>
              T.you("fine", () => {
                this.pay();
                T.they("cop3", () => {
                  T.end();
                  this.finish();
                });
              }),
            fine,
          ],
          [
            "Drive off",
            () => {
              T.end();
              this.flee();
            },
            "★",
          ],
        ]),
      ),
    );
  }

  step(dt) {
    const { g } = this,
      { p } = g,
      v = p.veh;
    if (!(g.tick % 30)) this.staff();
    for (const o of g.peds.filter((o) => o.cop && !o.dead)) {
      if (g.stars() && !(o.sleep > 0) && g.dist(o) < 35 && (g.stars() > 1 || o.hp < 90)) {
        // for something serious they come after you like the others
        g.peds.splice(g.peds.indexOf(o), 1);
        Object.assign(o, { duty: 0, post: null, quest: 0, fear: 0 });
        g.cops.push(o);
      }
    }
    this.quiet -= dt;
    this.over = false;
    if (this.stop) return this.pull(dt);
    const job = g.ms?.cur || (g.events.cur && g.events.last === "race"); // on a job nobody stops you
    if (p.mode !== "veh" || v.s.boat || v.s.air || g.stars() || job) {
      this.calm();
      this.car = null;
      return;
    }
    this.watch(v, dt);
  }
}
