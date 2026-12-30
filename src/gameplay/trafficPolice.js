// The traffic police: officers at the busy junctions, and a van for those who speed where nobody stands. They wave you to
// the side, walk up to your window and ask you why. Stars come only when you do not stop.
import { audio } from "../audio/audio.js";
import { LANDMARKS } from "./missions.js";
import { openLand } from "./player.js";
import { posePerson } from "../people/poses.js";
import { retire } from "../people/bodies.js";
import { CHOWK, signal } from "../world/landmarkSites.js";
import { clamp, hyp } from "../world/world.js";

const R = Math.random,
  SEES = 55, // metres
  ENOUGH = { seen: 2.5, unseen: 14 }, // so much recklessness until they act
  PEACE = 90; // seconds before they stop you again

const np = (n) => String(Math.round(n)).replace(/\d/g, (d) => "०१२३४५६७८९"[d]);

// what they say, and the fine in rupees
export const FAULTS = {
  fast: {
    fine: 1500,
    says: (s) => [
      `किन यति छिटो चलाउनुभएको? यहाँ ${np(s.limit)} मात्र हो, तपाईं ${np(s.kmh)} मा हुनुहुन्थ्यो।`,
      `Why are you driving so fast? The limit here is ${s.limit}, and you were doing ${s.kmh}.`,
    ],
  },
  wrong: {
    fine: 1000,
    says: () => [
      "यो एकतर्फी बाटो हो। किन उल्टो दिशाबाट आउनुभएको?",
      "This road is one-way. Why are you coming from the wrong side?",
    ],
  },
  red: {
    fine: 1500,
    says: () => ["रातो बत्ती देख्नुभएन? किन नरोकिनुभएको?", "Did you not see the red light? Why did you not stop?"],
  },
  crash: {
    fine: 2500,
    says: () => [
      "किन यसरी लापरबाही गरी चलाउनुभएको? मान्छेलाई चोट लाग्न सक्थ्यो।",
      "Why are you driving so recklessly? Somebody could have been hurt.",
    ],
  },
};

export class TrafficPolice {
  constructor(g) {
    this.g = g;
    this.times = 0; // how often you were stopped
    this.quiet = 0;
    this.calm();
    const spots = [
      ...LANDMARKS.filter((l) => /Chowk|Chaubiskothi|CG Landmark/i.test(l[0])).map((l) => [l[1], l[2]]),
      ...g.w.places.filter((q) => q.kind === "chowk").map((q) => [q.x, q.z]),
    ];
    this.posts = spots
      .filter(([x, z], i) => !spots.slice(0, i).some((o) => hyp(o[0] - x, o[1] - z) < 80))
      .map(([x, z]) => ({ x, z }));
  }
  calm() {
    this.sum = { fast: 0, wrong: 0, red: 0, crash: 0 };
  }

  // ---------- officers at the junctions ----------
  staff() {
    const { g } = this,
      day = g.time > 6 && g.time < 21;
    for (const P of this.posts) {
      if (P.o && !g.peds.includes(P.o)) P.o = null;
      if (P.o || !day || g.dist(P) > 100 || !g.w.ready(P.x, P.z)) continue;
      if (!P.at) {
        const q = g.w.nearestRoad(P.x, P.z, 2, 2);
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

  // ---------- what you do wrong ----------
  watch(v, dt) {
    const { g, sum } = this,
      { w } = g,
      kmh = Math.abs(v.v) * 3.6,
      q = w.nearestRoad(v.x, v.z, 4),
      S = Math.sin(v.yaw),
      C = Math.cos(v.yaw),
      town = w.wardAt(v.x, v.z) || w.townAt(v.x, v.z);
    for (const k in sum) sum[k] = Math.max(0, sum[k] - dt * 0.3);
    this.limit = (q?.r.kind === 0 ? 60 : 40) + (town ? 0 : 20);
    this.over = !!q && q.d < q.r.w / 2 + 3 && kmh > this.limit + 15;
    if (this.over) {
      sum.fast += (dt * (kmh - this.limit)) / 25;
      this.kmh = Math.max(kmh, sum.fast > 0.5 ? this.kmh || 0 : 0);
    }
    if (q?.r.one && q.d < q.r.w / 2 && kmh > 15 && (q.dx * S + q.dz * C) * q.r.one * Math.sign(v.v) < -0.75)
      sum.wrong += dt * 1.2;
    const lost = (this.car === v ? this.hp : v.hp) - v.hp;
    this.car = v;
    this.hp = v.hp;
    if (lost > 3) sum.crash += clamp(lost / 6, 1, 3);
    const dx = CHOWK.x - v.x,
      dz = CHOWK.z - v.z,
      line = hyp(dx, dz) - 28;
    if (this.line > 0 && line <= 0 && kmh > 12 && signal(Math.abs(dx) > Math.abs(dz) ? 1 : 0) === 2) sum.red += 3;
    this.line = line;
    const total = sum.fast + sum.wrong + sum.red + sum.crash;
    if (this.quiet > 0 || total < ENOUGH.seen) return;
    const by = g.peds.find((o) => o.cop && !o.dead && !(o.sleep > 0) && g.dist(o) < SEES);
    if (by || g.copSees(SEES) || total > ENOUGH.unseen) this.flag(by);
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
    if (!by && !this.van_()) return this.phone();
    audio.play("whistle", 1);
    if (by) g.talk.shout(by, "cop5");
    g.ui.toast("The traffic police want to talk to you. Stop at the side of the road.");
  }
  van_() {
    const { g } = this,
      q = g.spot(60, 160, 3);
    if (!q) return null;
    this.van = g.addVehicle("police", q.q.x, q.q.z, Math.atan2(q.q.dx, q.q.dz), "npc");
    this.van.quest = this.van.keep = 1;
    return this.van;
  }
  // the van drives to where you are and stops behind you
  come(dt) {
    const { g, van: v } = this,
      { p } = g,
      d = g.dist(v);
    if ((v.think = (v.think || 0) - dt) <= 0) {
      v.think = 2;
      v.path_ = d > 40 ? g.w.route(v.x, v.z, p.x, p.z).concat([p.x, p.z]) : [p.x, p.z];
      v.pi = g.w.ahead(v.path_, v.x, v.z);
    }
    v.pace = clamp((d - 11) * 0.7, 0, 24);
  }
  // it is an ordinary police car again
  leave() {
    const v = this.van;
    this.van = null;
    if (!v) return;
    Object.assign(v, { path_: null, quest: 0, keep: 0, drv: "police", ttl: undefined });
  }
  // nobody near you: they have your number. The first time it is only a warning
  phone() {
    const { fine } = this.stop,
      free = this.times === 1;
    this.g.ui.say(
      "Traffic Police, by phone",
      free ? "तपाईंको गाडी धेरै छिटो थियो। बिस्तारै चलाउनुस्।" : "तपाईंको गाडीको नम्बर टिपिएको छ। जरिवाना काटियो।",
      free
        ? "We have had a complaint about your driving. Slow down, or next time it costs you."
        : "We have written down your number. The fine is taken from your account.",
      6,
    );
    if (!free) this.g.pay(-fine, "Traffic fine");
    this.finish();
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
    if (this.van) this.come(dt);
    if (s.officer) {
      if (g.dist(s.officer) > 16 && p.sp > 4) return this.flee();
      s.wait = (s.wait || 0) + dt;
      if (s.wait > 40 && !g.talk.o) this.phone();
      return;
    }
    if (!still) {
      s.still = 0;
      const was = s.run;
      s.run += dt;
      if (was < 9 && s.run >= 9) g.ui.toast("Stop now, or the police will come after you.");
      if (this.van && g.dist(this.van) > 260) return this.phone();
      if (s.run > 18) this.flee();
      return;
    }
    s.still += dt;
    if (s.by && !s.by.dead && g.dist(s.by) < 35) s.officer = s.by;
    else if (!this.van) this.van_();
    else if (g.dist(this.van) < 24 && Math.abs(this.van.v) < 1.5) {
      const v = this.van;
      s.officer = this.officer(v.x + Math.cos(v.yaw) * 1.7, v.z - Math.sin(v.yaw) * 1.7);
      s.officer.van = v;
      audio.play("door", g.vol(v));
    }
    if (s.officer) {
      s.officer.duty = "stop";
      s.officer.quest = 1;
      s.officer.post = null;
    } else if (s.still > 30) this.phone();
  }

  // an officer who walks to you or back again; stepPeds() calls this
  move(o, dt) {
    const { g } = this,
      { p } = g,
      v = p.veh,
      goes = o.duty === "stop";
    let to = p;
    if (!goes) to = o.van || { x: o.home[0], z: o.home[1] };
    else o.home ||= [o.x, o.z, o.yaw, "traffic"];
    const car = goes ? v : o.van,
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
    else if (o.van) o.gone = 1;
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
    const me = g.p.who === "richa" ? "Richa" : "Saurav",
      rs = (n) => `रु ${n.toLocaleString("en-IN")}`,
      they = (line, k, then) => T.put(T.who(o), T.line(o, line, k), then),
      you = (line, then) => T.put(me, T.line(null, line, "y_traffic"), then),
      leave = () => {
        T.end();
        this.finish();
      },
      slow = () => they(["गाडी बिस्तारै चलाउनुस् है।", "Drive slowly, please."], "cop3", leave),
      pay = (n) => () => {
        g.pay(-Math.min(n, g.p.money), "Traffic fine");
        slow();
      };
    T.open(o);
    they(FAULTS[s.why].says(s), "traffic", () =>
      T.menu([
        [
          "Sorry, I was in a hurry",
          () =>
            you(["माफ गर्नुहोस्, अलि हतार थियो।", "Sorry, I was in a hurry."], () =>
              this.times === 1
                ? they(["ल, यसपालिलाई भयो।", "All right, only a warning this time."], "traffic", slow)
                : they(
                    [`सबैले यही भन्छन्। जरिवाना ${np(s.fine)} रुपैयाँ।`, `That is what everybody says. ${rs(s.fine)}.`],
                    "traffic",
                    pay(s.fine),
                  ),
            ),
        ],
        ["Here is the fine", () => you(["हुन्छ, जरिवाना लिनुस्।", "Here is the fine."], pay(s.fine)), rs(s.fine)],
        [
          "That was not me!",
          () =>
            you(["मैले त केही गरेकै छैन!", "I have done nothing wrong!"], () =>
              R() < 0.35
                ? they(["ठीक छ, जानुस्। मैले राम्ररी देखिनँ।", "Fine, go. I did not see it clearly."], "traffic", slow)
                : they(
                    ["झुट नबोल्नुस्! अब दोब्बर तिर्नुस्।", "Do not lie to me! Now you pay double."],
                    "traffic",
                    pay(s.fine * 2),
                  ),
            ),
          `free or ${rs(s.fine * 2)}`,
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
    );
  }

  step(dt) {
    const { g } = this,
      { p } = g,
      v = p.veh;
    if (!(g.tick % 30)) this.staff();
    for (const o of g.peds.filter((o) => o.cop && !o.dead)) {
      if (o.gone) {
        g.scene.remove(retire(o.m));
        g.peds.splice(g.peds.indexOf(o), 1);
      } else if (g.stars() && !(o.sleep > 0) && g.dist(o) < 35 && (g.stars() > 1 || o.hp < 90)) {
        // for something serious they come after you like the others
        g.peds.splice(g.peds.indexOf(o), 1);
        Object.assign(o, { duty: 0, post: null, quest: 0, fear: 0 });
        g.cops.push(o);
      }
    }
    if (this.van && !this.stop) this.leave();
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
