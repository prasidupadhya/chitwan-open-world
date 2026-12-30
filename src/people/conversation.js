// Talking to people. Every line is spoken in Nepali by a recorded voice, with English underneath. Everybody has their own name and voice.
// L = what they say, Q = questions they ask you (each with your two possible answers and their reply), Y = what you say, O = what you order.

import { audio, loud } from "../audio/audio.js";
import { SPICY } from "../gameplay/dishes.js";
import { LANDMARKS } from "../gameplay/missions.js";
import { feel, moodOf } from "./face.js";
import { L, O, Q, Y } from "./lines.js";
import { F1, FEM, M1, OLD, POOL, S1 } from "./names.js";
import { angDiff, clamp, hyp } from "../world/world.js";

const KEYS = "1234567890QWRTYUI"; // E and C already mean something here

const ME = { saurav: "Saurav", richa: "Richa" },
  HOT = new Set([
    "momo",
    "taas",
    "sekuwa",
    "samosa",
    "jhol",
    "cmomo",
    "chowmein",
    "thukpa",
    "samay",
    "chatpate",
    "pani",
    "laphing",
    ...SPICY,
  ]);

const any = (a) => a[(Math.random() * a.length) | 0],
  shuffle = (a) =>
    a
      .map((x) => [Math.random(), x])
      .sort((p, q) => p[0] - q[0])
      .map((x) => x[1]);

const ALL = {
  hi: ["hi8", "hi9", "hi10", "hi14", "hi4", "hi1", "hi2"],
  ok: ["ok1", "ok2", "ok3", "ok4", "ok5"],
  nw: ["nw1", "nw2", "nw3", "nw4", "nw5", "nw6"],
  ab: ["ab1", "ab2", "ab3"],
  jk: ["jk1", "jk2", "jk4", "jk6", "jk7", "jk8", "jk13", "jk14", "jk16"],
};

const NAMASTE_KEYS = new Set(["hi1", "hi2", "hi3", "hi5", "hi6", "hi7"]);

const FIT = {
  tourist: { hi: ["hi5"], ok: ["ok6"], nw: ["nw7"], ab: ["ab6"], jk: ["jk3", "jk16"] },
  elder: { hi: ["hi6"], ok: ["ok7"], nw: ["nw8"], ab: ["ab7"], jk: ["jk5", "jk11"] },
  sadhu: { hi: ["hi6"], ok: ["ok7"], nw: ["nw8"], ab: ["ab8"], jk: ["jk11"] },
  farmer: { ok: ["ok8"], nw: ["nw9"], ab: ["ab4"], jk: ["jk4"] },
  tharu: { ok: ["ok8"], nw: ["nw9", "nw10"], ab: ["ab13"], jk: ["jk4", "jk16"] },
  office: { ab: ["ab5"], jk: ["jk8"] },
  gym: { ok: ["ok9"], ab: ["ab9"], jk: ["jk10"] },
  young: { ok: ["ok9"], ab: ["ab14"], jk: ["jk7", "jk14"] },
  shop: { hi: ["hi7"], ab: ["ab11"], jk: ["jk9"] },
  waiter: { hi: ["hi7"], ab: ["ab10"], jk: ["jk13"] },
  local: { nw: ["nw10"], ab: ["ab12"], jk: ["jk14"] },
};

export class Talk {
  constructor(g) {
    this.g = g;
    this.el = document.getElementById("talk");
    this.sub = document.getElementById("tsub");
    this.opt = document.getElementById("topt");
    this.friends = new Set(g.view.friends || []);
    this.used = new Set();
    this.vq = [];
    this.heard = [];
    this.spk = new Set();
  }
  // a name nobody else has, and a voice of the right sex that nobody nearby is using
  person(o) {
    const b = o.m.userData.who || "m_young",
      u = o.m.userData;
    if (u.nm) return u;
    let n = 0,
      nm;
    do {
      const f = FEM(b);
      nm = OLD[b]
        ? /tourist|sadhu/.test(b)
          ? any(OLD[b])
          : `${any(OLD[b])} ${any(S1)}`
        : `${any(f ? F1 : M1)} ${any(S1)}`;
    } while (this.used.has(nm) && ++n < 40);
    this.used.add(nm);
    if (this.used.size > 500) this.used.clear();
    u.nm = nm;
    const f_ = FEM(b),
      L_ =
        POOL[
          o.role
            ? f_
              ? "sf"
              : "sm"
            : o.cop
              ? f_
                ? "cf"
                : "cm"
              : b === "m_tourist"
                ? "tm"
                : b === "f_tourist"
                  ? "tf"
                  : b === "f_elder"
                    ? "fo"
                    : b === "m_topi" || b === "m_sadhu"
                      ? "mo"
                      : FEM(b)
                        ? "f"
                        : "m"
        ],
      q = L_.filter((v) => !this.vq.includes(v));
    u.vc = any(q.length ? q : L_);
    this.vq.push(u.vc);
    if (this.vq.length > 13) this.vq.shift();
    return u;
  }
  by(t) {
    // lines that fit the person; only ones this voice has recorded, and none twice from the same mouth
    const o = this.o,
      u = o?.m.userData || {},
      b = u.who || "",
      k = o?.cop
        ? "cop"
        : o?.role === "shop" || o?.keeper
          ? "shop"
          : o?.role
            ? "waiter"
            : /tourist/.test(b)
              ? "tourist"
              : /sadhu/.test(b)
                ? "sadhu"
                : /elder|topi/.test(b)
                  ? "elder"
                  : /tharu/.test(b)
                    ? "tharu"
                    : /farmer/.test(b)
                      ? "farmer"
                      : /office|suit/.test(b)
                        ? "office"
                        : /gym|active|tank/.test(b)
                          ? "gym"
                          : /young|crop|shorts|polo/.test(b)
                            ? "young"
                            : "local",
      F = FIT[k]?.[t] || [],
      A = ALL[t],
      vc = o && this.person(o).vc,
      said = (u.said ||= []),
      has = (L_) => L_.filter((q) => audio.has(vc, q)),
      fresh = (L_) => L_.filter((q) => !said.includes(q));
    let P = fresh(has(F));
    if (t === "hi") {
      // Context-aware greeting: strict clock & pre-rain check, keep "namaste" occasional (~15%)
      const hr = this.g.time ?? 12,
        rain = this.g.weather?.rain || 0,
        overcast = this.g.view?.overcast || 0,
        preRain = overcast > 0.45 && rain < 0.15,
        ctx = preRain
          ? ["hi13", "hi8", "hi10"]
          : hr >= 5 && hr < 10
            ? ["hi11", "hi8", "hi14"]
            : hr >= 17.5 && hr < 21.5
              ? ["hi12", "hi10", "hi9"]
              : ["hi8", "hi9", "hi10", "hi14"];
      const nonNamaste = fresh(has([...ctx, ...A.filter((q) => !NAMASTE_KEYS.has(q))]));
      if (nonNamaste.length && Math.random() < 0.85) P = nonNamaste;
      else if (!P.length) P = fresh(has(A));
    } else if (!P.length || Math.random() < 0.25) P = fresh(has(A));
    if (!P.length) P = has(A);
    const q = P.length ? P[(Math.random() * P.length) | 0] : A[0];
    said.push(q);
    if (said.length > 14) said.shift();
    return q;
  }
  who(o) {
    return (o.cop ? "Officer " : "") + this.person(o).nm;
  }
  pick(...ks) {
    const v = this.o && this.person(this.o).vc,
      ok = ks.filter((k) => audio.has(v, k)),
      fresh = ok.filter((k) => !this.heard.includes(k)),
      k = any(fresh.length ? fresh : ok.length ? ok : ks);
    this.heard.push(k);
    if (this.heard.length > 16) this.heard.shift();
    return k;
  }
  near() {
    const g = this.g,
      p = g.p;
    if (this.o || p.mode !== "foot" || p.mount || p.down || p.swim || g.stars()) return null;
    if (g.places.room) return this.inside();
    if (p.pose) return this.vendor;
    let b = null,
      bd = 2.7;
    for (const T of [g.peds, g.cops])
      for (const o of T) {
        if (o.dead || o.fear > 0 || o.foe || o.quest || o.m.userData.rag || o.sleep > 0) continue;
        const d = g.dist(o);
        if (d < bd && Math.abs(angDiff(p.yaw, Math.atan2(o.x - p.x, o.z - p.z))) < 1.5) {
          bd = d;
          b = o;
        }
      }
    return b;
  }
  // someone in a restaurant or shop: wrapped so that they can be spoken to like anybody in the street
  wrap(q, role) {
    const R = this.g.places.room;
    return (q.ob ||= {
      q,
      role: role || q.role,
      what: q.what,
      show: q.show,
      m: q.m,
      sp: 1,
      get x() {
        return R.ox + q.x;
      },
      get z() {
        return R.oz + q.z;
      },
      y: 6000 + (q.y || 0),
      get yaw() {
        return q.m.rotation.y;
      },
      set yaw(v) {
        q.m.rotation.y = v;
      },
    });
  }
  inside() {
    const g = this.g,
      p = g.p,
      R = g.places.room;
    let b = null,
      bd = p.pose ? 2.6 : 2.1;
    for (const q of R.people) {
      if (q.busy) continue;
      const d = hyp(R.ox + q.x - p.x, R.oz + q.z - p.z) - (q.role ? 0.9 : 0);
      if (d < bd) {
        bd = d;
        b = q;
      }
    }
    return b && this.wrap(b, b.role);
  }
  // one spoken line; o = null is you. Returns its length in seconds. prio: 3=conversation/player, 2=urgent/police/danger, 1=ambient
  line(o, W, k, prio = 3) {
    const g = this.g,
      you = !o;
    if (o?.dead) return ["", "", 0];
    const v = you ? g.p.who : this.person(o).vc,
      [np, en] = v[0] === "t" ? [W[1], ""] : W,
      far = k === "help" ? 70 : 34,
      d = you || g.places.room ? 1 : loud(g.dist(o), far),
      rawT = audio.say(v, k, d, you ? g.p.mesh : o.m, you ? 0 : far, prio);
    if (rawT < 0) return ["", "", 0]; // refused by central speech manager: no silent subtitle or lip movement
    const T = rawT || clamp(np.length * 0.075, 1.1, 4.5),
      s = o || g.p;
    s.speak = T;
    this.spk.add(s);
    {
      const m = moodOf(k);
      if (m) feel(you ? g.p.mesh : o.m, m, T + 0.6);
      if (/^(jk|y_joke|y_nice|y_o_good|w_glad)/.test(k)) {
        const q = you ? this.o : o === this.o ? g.p : this.ch && (this.ch.a === o ? this.ch.b : this.ch.a);
        if (q) feel(q.m || q.mesh, "glad", 2.4, /^jk/.test(k) ? T * 0.85 : 0.5);
      }
      if (/^y_rob/.test(k) && this.o) feel(this.o.m, "afraid", 6, 0.3);
    }
    return [np, en, T];
  }
  shout(o, k, chance = 1) {
    const g = this.g;
    if (!o || o.dead || !L[k]) return;
    const urgent = /^(cop|no\d|run|help|ow|fear|drv)/.test(k);
    const prio = urgent ? 2 : 1;
    if (
      Math.random() > chance ||
      g.t - (o.shoutT || -9) < 6 ||
      g.t - (this.shT || -9) < (urgent ? 1.8 : 2.6) ||
      g.dist(o) > (k === "help" ? 60 : 18) ||
      (audio.speechActive() && prio <= 1)
    )
      return;
    o.shoutT = this.shT = g.t;
    const [np, en] = this.line(o, L[k], k, prio);
    if (np && g.dist(o) < (k === "help" ? 60 : 10) && !this.o) g.ui.say(this.who(o), np, en);
  }
  mine(k) {
    const [np, en] = this.line(null, Y[k], "y_" + k);
    return [np, en];
  }
  // people who stand together talk to each other; you hear them from where they stand, and close by you can read along
  chatter(dt) {
    const g = this.g,
      c = this.ch;
    if (c) {
      const gone = (o) => o.dead || o.talk || o.fear > 0 || o.down || !g.peds.includes(o);
      if (gone(c.a) || gone(c.b) || this.o || g.places.room || g.dist(c.a) > 46) return void (this.ch = null);
      for (const [q, r] of [
        [c.a, c.b],
        [c.b, c.a],
      ])
        if (!q.post || q.post[3] !== "sit") {
          const d = angDiff(q.yaw, Math.atan2(r.x - q.x, r.z - q.z));
          q.yaw += clamp(d, -2.4 * dt, 2.4 * dt);
          q.pause = Math.max(q.pause || 0, 0.6);
        }
      if ((c.t -= dt) > 0) return;
      const s = c.L[c.i];
      if (!s) {
        this.ch = null;
        this.chT = 6 + Math.random() * 12;
        return;
      }
      const o = c.i % 2 ? c.b : c.a;
      if (audio.speechActive()) {
        c.t = 0.4;
        return;
      }
      const [np, en, T] = this.line(o, L[s], s, 1);
      c.i++;
      c.t = T + 0.45 + Math.random() * 0.6;
      if (np && g.dist(o) < 7 && g.p.mode === "foot") g.ui.say(this.who(o), np, en, T + 0.4);
      return;
    }
    if ((this.chT = (this.chT ?? 5) - dt) > 0) return;
    this.chT = 1.5;
    if (this.o || g.places.room || g.stars() || g.p.mode === "dead") return;
    const A = g.peds.filter(
      (o) =>
        !o.dead &&
        !o.talk &&
        !(o.fear > 0) &&
        !o.foe &&
        !o.quest &&
        !o.follow &&
        !(o.sleep > 0) &&
        g.dist(o) < 30 &&
        (o.post || (o.v || 0) < 0.3),
    );
    let best = null;
    for (const a of A)
      for (const b of A) {
        if (a === b) continue;
        const d = hyp(a.x - b.x, a.z - b.z);
        if (d < 5 && d > 0.4 && !(a.chT > g.t) && (!best || g.dist(a) < best[2])) best = [a, b, g.dist(a)];
      }
    if (!best) return;
    const [a, b] = best,
      va = this.person(a).vc;
    if (this.person(b).vc === va) {
      const P = POOL[FEM(b.m.userData.who || "") ? "f" : "m"].filter((v) => v !== va);
      this.person(b).vc = any(P);
    }
    const vb = this.person(b).vc,
      pick = (v, ...ks) => {
        const P = ks.filter((k) => audio.has(v, k));
        return P.length ? any(P) : null;
      },
      nw = ["nw1", "nw2", "nw3", "nw4", "nw5", "nw6"],
      jk = ["jk1", "jk2", "jk4", "jk6", "jk7", "jk8", "jk13", "jk14", "jk16"],
      ok = ["ok1", "ok2", "ok3", "ok4", "ok5"];
    const greet = pick(va, "hi8", "hi9", "hi10", "hi14", "hi4", "hi2"),
      L_ = (
        greet
          ? [greet, pick(vb, ...ok), pick(va, ...nw), pick(vb, ...jk)]
          : [pick(va, "hi4", "hi1"), pick(vb, ...nw), pick(va, ...jk), pick(vb, "jk6", "jk13", "jk14")]
      )
        .concat(pick(va, "by1", "by2"), pick(vb, "by2", "by1"))
        .filter(Boolean);
    if (L_.length < 4) return;
    a.chT = b.chT = g.t + 60;
    this.ch = { a, b, L: L_, i: 0, t: 0.2 };
  }
  // ---------- one conversation ----------
  open(o) {
    const g = this.g,
      p = g.p;
    if (this.walk && this.o && this.o !== o) this.with = this.o;
    this.o = o;
    p.talk = o;
    o.talk = 1;
    o.pause = 0;
    p.aim = 0;
    if (!p.pose) p.sp = 0;
    this.turns = 0;
    this.walk = 0;
    this.asked = o.m.userData.asked ||= new Set();
    g.phone?.close();
    document.body.classList.add("talking");
    this.el.hidden = false;
    document.exitPointerLock?.();
  }
  start(o) {
    this.open(o);
    const r = o.role;
    if (r === "waiter" || r === "vendor") {
      if (this.g.p.pose) return this.table();
      if (r === "waiter" && !o.menu) {
        this.end();
        return this.g.places.order(this.g.places.room);
      }
      return this.serve();
    }
    if (r === "shop") return this.keeper();
    this.you("hi", () =>
      this.they(o.cop ? "cop4" : o.met ? "hi4" : this.by("hi"), () =>
        o.cop ? this.root() : this.askYou() || this.root(),
      ),
    );
  }
  put(name, [np, en, T], then) {
    const h = (t, x) => Object.assign(document.createElement(t), { textContent: x });
    this.sub.replaceChildren(h("b", name), h("span", np), h("small", en));
    this.opt.replaceChildren();
    this.L = null;
    this.wait = T + 0.12;
    this.then = then;
  }
  you(k, then) {
    this.put(ME[this.g.p.who], this.line(null, Y[k] || O[k.slice(2)], "y_" + k), then);
  }
  they(k, then) {
    this.put(this.who(this.o), this.line(this.o, L[k], k), then);
  }
  menu(M) {
    M = M.filter(Boolean);
    this.L = M;
    this.opt.classList.toggle("many", M.length > 8);
    this.opt.replaceChildren(
      ...M.map((q, i) => {
        const b = document.createElement("button");
        const n = document.createElement("b");
        n.textContent = KEYS[i] || "•";
        b.append(n);
        const s = document.createElement("span");
        s.textContent = q[0];
        b.append(s);
        if (q[2]) {
          const t = document.createElement("i");
          t.textContent = q[2];
          b.append(t);
        }
        b.disabled = !!q[3];
        b.onclick = () => this.choose(i);
        return b;
      }),
    );
  }
  choose(i) {
    const q = this.L?.[i];
    if (!q || q[3]) {
      if (this.wait > 0.3) this.wait = 0.3;
      return;
    }
    this.L = null;
    q[1]();
  }
  ask(k, r, f) {
    return () =>
      this.you(k, () => {
        f?.();
        this.they(typeof r === "function" ? r() : r, () => this.next());
      });
  }
  mark(q, n) {
    if (q) this.g.ui.setWay(q, n);
  }
  // they are curious about you too: a question they have not asked you before
  askYou() {
    const o = this.o,
      v = this.person(o).vc,
      ks = shuffle(Object.keys(Q)).filter((k) => !this.asked.has(k) && audio.has(v, "q_" + k)),
      k = ks.find((k) => !this.heard.includes("q_" + k)) || ks[0];
    if (!k) return false;
    this.asked.add(k);
    this.heard.push("q_" + k);
    const [q, a, ra, b, rb] = Q[k],
      ans = (w, i, r) => [
        w[1],
        () =>
          this.put(ME[this.g.p.who], this.line(null, w, `y_q_${k}${i}`), () =>
            this.put(this.who(o), this.line(o, r, `q_${k}${i}`), () => {
              o.mood = (o.mood || 0) + 0.5;
              this.next();
            }),
          ),
      ];
    this.put(this.who(o), this.line(o, q, "q_" + k), () => this.menu([ans(a, "a", ra), ans(b, "b", rb)]));
    return true;
  }
  next() {
    if (++this.turns > 9) return this.they(this.pick("by1", "by2"), () => this.end());
    if (!this.o.cop && this.turns % 2 === 0 && Math.random() < 0.75 && this.askYou()) return;
    this.root();
  }
  root() {
    const g = this.g,
      o = this.o,
      near = (k) => g.places.list.filter((q) => q.k === k).sort((a, b) => g.dist(a) - g.dist(b))[0],
      goto = (k) => () => {
        const q = near(k);
        if (q) this.mark([q.x + q.dx * 2, q.z + q.dz * 2], q.n);
      },
      name = this.who(o),
      fr = this.friends.has(name),
      m = o.mood || 0,
      street = !o.q;
    this.menu([
      ["How are you?", this.ask("how", () => this.by("ok"))],
      ["What's new around here?", this.ask("news", () => this.by("nw"))],
      ["What do you do?", this.ask("about", () => (o.cop ? "ab1" : this.by("ab")))],
      [
        "Ask for directions…",
        () =>
          this.menu([
            ["Good food nearby?", this.ask("food", "fd", goto("eat"))],
            [
              "Any work?",
              this.ask("work", "wk", () => {
                const d = g.ms.defs
                  .filter((d) => !g.ms.done.has(d.id))
                  .sort((a, b) => g.dist({ x: a.at[0], z: a.at[1] }) - g.dist({ x: b.at[0], z: b.at[1] }))[0];
                if (d) this.mark([...d.at], d.n);
              }),
            ],
            ["Where can I buy clothes?", this.ask("cloth", "wy", goto("clothes"))],
            [
              "Which way is Sauraha?",
              this.ask("way", "wy", () => {
                const s = LANDMARKS.find((l) => l[0] === "Sauraha");
                if (s) this.mark([s[1], s[2]], "Sauraha");
              }),
            ],
            ["Never mind", () => this.root()],
          ]),
      ],
      !o.cop && ["Tell me a joke", this.ask("joke", () => this.by("jk"))],
      !o.cop && [
        "You look really good today",
        this.ask("nice", m > 2 ? "ty3" : m >= 1 ? "ty2" : "ty1", () => {
          o.mood = m + 1;
        }),
      ],
      !o.cop &&
        street &&
        !this.walk && ["Let's talk while we walk", () => this.you("walk", () => this.they("wa1", () => this.stroll()))],
      !o.cop &&
        street && [
          "Shall we have some tea?",
          () => {
            const yes = m > 0 || Math.random() < 0.5,
              q =
                [
                  ...g.places.list.filter(
                    (q) =>
                      q.k === "eat" && g.dist(q) < 900 && g.places.menu(q).L.some((f) => /chiya|coffee/.test(f.id)),
                  ),
                  ...g.stalls.list
                    .filter((s) => s.k === "chiya" && !s.wait)
                    .map((s) => ({ x: s.x, z: s.z, dx: s.dx, dz: s.dz, n: "Tea stall" })),
                ].sort((a, b) => g.dist(a) - g.dist(b))[0] || near("eat");
            this.you("tea", () =>
              this.they(yes ? "te1" : "te2", () => {
                if (!yes) return this.next();
                if (q) this.mark([q.x + q.dx * 2, q.z + q.dz * 2], q.n);
                this.stroll();
              }),
            );
          },
        ],
      !o.cop &&
        m >= 1 &&
        !fr && [
          "What's your ID? I'll follow you",
          this.ask("add", "ad", () => {
            this.friends.add(name);
            g.phone?.friend(name, o.m.userData.who);
          }),
        ],
      !o.cop && street && !m && ["Give me your money!", () => this.you("rob", () => this.rob())],
      ["Goodbye", () => this.you("bye", () => this.they(this.pick("by1", "by2"), () => this.end()))],
    ]);
  }
  // the walk goes on after a door, a ride or a meal
  again(o) {
    this.o = o;
    this.asked = o.m.userData.asked ||= new Set();
    this.turns = 0;
    this.walk = 1;
    this.wait = 0;
    o.talk = 0;
    o.follow = 1;
    o.pal = 420;
    o.fear = 0;
    this.el.hidden = false;
    this.el.classList.add("walk");
    this.root();
  }
  say1(o, k) {
    const [np, en] = this.line(o, L[k], k);
    this.g.ui.say(this.who(o), np, en);
  }
  stroll() {
    const o = this.o,
      p = this.g.p;
    this.walk = 1;
    p.talk = null;
    o.talk = 0;
    o.follow = 1;
    o.pal = 420;
    document.body.classList.remove("talking");
    this.el.classList.add("walk");
    this.g.ui.relock?.();
    this.next();
  }
  rob() {
    const g = this.g,
      o = this.o,
      give = Math.random() < (g.p.weapon ? 0.85 : 0.5);
    this.they(give ? "no2" : "no1", () => {
      this.end();
      o.fear = 14;
      if (give) g.pay(300 + ((Math.random() * 1800) | 0), "Robbery");
      if (Math.random() < 0.7) g.wanted(1);
    });
  }
  // ---------- ordering, out loud ----------
  serve() {
    this.bill = [];
    this.they("w_hi", () => this.dishes());
  }
  dishes() {
    if (!this.bill.length && !this.poor && this.o.menu.every((f) => f.c > this.g.p.money)) {
      this.poor = 1;
      return this.they("w_poor", () => this.end());
    }
    this.poor = 0;
    const g = this.g,
      o = this.o,
      total = this.bill.reduce((a, f) => a + f.c, 0),
      rs = (n) => "रु " + Math.round(n).toLocaleString("en-IN");
    this.menu([
      ...o.menu.map((f) => [
        f.n,
        () => this.you("o_" + f.id, () => this.took(f)),
        rs(f.c),
        g.p.money < total + f.c || this.bill.length > 3,
      ]),
      !this.bill.length && [
        "What's good today?",
        () =>
          this.you("o_rec", () =>
            this.they(
              o.menu.some((f) => f.id === "taas") && o.menu.some((f) => f.id === "jhol") ? "w_rec" : "w_rec2",
              () => this.dishes(),
            ),
          ),
      ],
      this.bill.length
        ? [
            `That's all, thank you (${rs(total)})`,
            () => this.you("o_done", () => this.guestOrder(total, () => this.they("w_ok1", () => this.sit()))),
          ]
        : ["Nothing, thanks", () => this.you("bye", () => this.they("w_ty", () => this.end()))],
    ]);
  }
  guestOrder(total, then) {
    const g = this.g,
      q = g.places.room?.guest,
      out = !q && this.with && !this.with.dead && g.dist(this.with) < 7 ? this.with : null,
      o = q ? q.ob : out;
    if (!o) return then();
    const b = this.bill,
      left = g.p.money - total,
      sp = this.o.menu[0];
    let f = Math.random() < 0.5 ? b[0] : sp,
      k = f === b[0] ? "g_same" : "g_spec";
    if (f.c > left) {
      f = b[0];
      k = "g_same";
    }
    if (f.c > left) {
      f = null;
      k = "g_no";
    }
    b.guest = f;
    this.put(this.who(o), this.line(o, L[k], k), then);
  }
  took(f) {
    const go = () => {
      this.bill.push(f);
      this.they("w_more", () => this.dishes());
    };
    if (HOT.has(f.id) && !this.spice) {
      this.they("w_hot", () =>
        this.menu([
          [
            "Make it spicy!",
            () => {
              this.spice = 2;
              this.you("o_hot", () => this.they("w_hoty", go));
            },
          ],
          [
            "Not too spicy",
            () => {
              this.spice = 1;
              this.you("o_mild", () => this.they("w_mild", go));
            },
          ],
        ]),
      );
    } else go();
  }
  sit() {
    const o = this.o,
      b = this.bill;
    this.spice = 0;
    this.end(1);
    o.seat(b);
  }
  table() {
    const e = this.g.places.meal || this.g.stalls.meal;
    if (e && !e.asked) {
      e.asked = 1;
      return this.they("w_good", () =>
        this.menu([
          ["It's delicious!", () => this.you("o_good", () => this.they("w_glad", () => this.end()))],
          ["It's all right", () => this.you("o_so", () => this.they("w_sorry", () => this.end()))],
        ]),
      );
    }
    this.root();
  }
  keeper() {
    const o = this.o;
    this.they("s_hi", () =>
      this.menu([
        [
          o.what || "Show me what you have",
          () =>
            this.you("o_look", () => {
              this.end();
              o.show();
            }),
        ],
        ["How are you?", this.ask("how", () => this.by("ok"))],
        ["What's new around here?", this.ask("news", () => this.by("nw"))],
        ["Goodbye", () => this.you("bye", () => this.they("w_ty", () => this.end()))],
      ]),
    );
  }
  end(keep) {
    const p = this.g.p,
      o = this.o;
    this.el.hidden = true;
    this.el.classList.remove("walk");
    document.body.classList.remove("talking");
    if (o) {
      o.m.userData.look = null;
      if (!o.met && !o.duty) this.g.today.did("talk");
      o.met = 1;
      o.talk = 0;
      o.pause = 1;
      if (this.walk) {
        o.follow = 0;
        o.pal = 0;
      }
    }
    p.talk = null;
    this.o = this.L = this.then = null;
    this.walk = 0;
    this.wait = 0;
    if (!keep) this.g.ui.relock?.();
  }
  key(c) {
    const m = /^(?:Digit|Numpad)(\d)$/.exec(c);
    if (m) {
      this.choose((+m[1] + 9) % 10);
      return true;
    }
    const q = !this.walk && this.L ? KEYS.indexOf(c.replace("Key", "")) : -1;
    if (q > 9 && q < this.L.length) {
      this.choose(q);
      return true;
    }
    if (c === "Escape" || c === "KeyC") {
      this.end();
      return true;
    }
    if (!this.walk && (c === "KeyE" || c === "Space" || c === "Enter")) {
      if (this.wait > 0.1) this.wait = 0.05;
      return true;
    }
    return !this.walk;
  }
  step(dt) {
    this.chatter(dt);
    const g = this.g,
      p = g.p;
    for (const s of this.spk) {
      s.speak -= dt;
      const m = s === p ? p.mesh : s.m;
      m.userData.say = s.speak > 0 ? audio.level(m) : 0;
      if (s.speak <= 0) this.spk.delete(s);
    }
    const o = this.o,
      eye = (a, b, y) => {
        const m = a.m || a.mesh,
          L = (m.userData.look ||= [0, 0, 0]);
        L[0] = b.x;
        L[1] = y + 1.58;
        L[2] = b.z;
      };
    if (this.ch) {
      eye(this.ch.a, this.ch.b, this.ch.b.y);
      eye(this.ch.b, this.ch.a, this.ch.a.y);
    }
    if (!o) {
      if (this.lk_) this.lk_ = p.mesh.userData.look = null;
      return;
    }
    eye(p, o, o.y);
    eye(o, p, p.y);
    this.lk_ = 1;
    if (o.dead || o.fear > 0 || (p.mode !== "foot" && !o.duty) || p.down || g.stars() || (this.walk && g.dist(o) > 14))
      return this.end();
    if (this.wait > 0 && (this.wait -= dt) <= 0) {
      const f = this.then;
      this.then = null;
      f?.();
    }
  }
}
