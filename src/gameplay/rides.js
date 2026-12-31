// Driving passengers. Every ride pays more than the one before, but the money stays in the pot until you take it: an
// accident, a late arrival or the police, and it is gone.
import { audio } from "../audio/audio.js";
import { LANDMARKS } from "./missions.js";
import { openLand } from "./player.js";
import { L, toKey } from "../people/lines.js";
import { landAt } from "../people/whoIsOut.js";
import { posePerson } from "../people/poses.js";
import { hyp } from "../world/world.js";

const R = Math.random,
  pick = (a) => a[(R() * a.length) | 0],
  WHO = ["m_polo", "f_kurta", "m_topi", "f_sari", "m_office", "f_elder", "m_young", "f_sari2"],
  rs = (n) => `रु ${Math.round(n).toLocaleString("en-IN")}`,
  more = (streak) => 1 + 0.25 * Math.min(8, streak);

/** What a ride pays. late: 0 on time to 1, no time left. */
export const fareOf = ({ metres, left, smooth, exact, lucky, streak }) =>
  Math.round(
    ((900 + 2.6 * metres) *
      (1 + 0.3 * left + (smooth ? 0.15 : 0) + (exact ? 0.2 : 0)) *
      more(streak) *
      (lucky ? 3 : 1)) /
      10,
  ) * 10;

export class Rides {
  constructor(g) {
    this.g = g;
    this.on = false;
    this.streak = this.pot = 0;
    this.gone = []; // passengers who have arrived and walk out of the picture
  }
  start() {
    const { g } = this,
      v = g.p.veh;
    if (!v || v.s.boat || v.s.air || v.k === "bmx") return g.ui.toast("Get into a car or onto a motorbike first.");
    if (g.ms.cur) return g.ui.toast("Finish your job first.");
    this.on = true;
    this.streak = this.pot = 0;
    this.wait = 0;
    g.ui.toast("You drive passengers now. Look for the marker.");
  }
  cash() {
    if (this.pot) this.g.pay(this.pot, `${this.streak} ${this.streak > 1 ? "rides" : "ride"}`);
    this.stop();
  }
  stop() {
    if (this.c) this.gone.push(this.c);
    if (this.c?.m.parent !== this.g.scene) this.out();
    this.on = false;
    this.c = null;
    this.streak = this.pot = 0;
    this.g.ui.setWay(null);
  }
  lose(why) {
    const { g, pot } = this;
    g.ui.toast(`${why}${pot ? ` You lose the ${rs(pot)} in the pot.` : ""}`);
    audio.play("bad");
    this.stop();
  }
  // somebody by the road, and where they want to go
  find() {
    const { g } = this,
      q = g.spot(70, 290, 3);
    if (!q) return;
    const f = q.r.w / 2 + 0.9,
      x = q.q.x + q.q.dz * f, // on the left, where the traffic stops; the other side can be the middle of a big road
      z = q.q.z - q.q.dx * f;
    if (!openLand(g.w, x, z) || g.w.canalAt(x, z, 1) || landAt(g.w, x, z) === "wild") return;
    const to = pick(
        LANDMARKS.filter((l) => {
          const d = hyp(l[1] - x, l[2] - z);
          return d > 450 && d < 2600 && l[0] !== "Narayani Bridge";
        }),
      ),
      D = to && g.w.nearestRoad(to[1], to[2], 3, 2);
    if (!D) return;
    const P = g.w.route(x, z, D.x, D.z);
    let metres = 0;
    for (let i = 2; i < P.length; i += 2) metres += hyp(P[i] - P[i - 2], P[i + 1] - P[i - 1]);
    const c = (this.c = g.events.person({ who: pick(WHO) }, x, z, Math.atan2(-q.q.dz, q.q.dx)));
    Object.assign(c, { to: to[0], at: [D.x, D.z], metres, limit: metres / 9 + 25, lucky: R() < 0.1, duty: 1 });
    g.ui.setWay([x, z], "your passenger");
  }
  board(v) {
    const { g, c } = this;
    c.v = v;
    c.hp = v.hp;
    c.left = c.limit;
    c.m.removeFromParent();
    if (v.s.two) {
      v.m.add(c.m);
      c.m.position.set(0, 0.34, -0.52);
      c.m.rotation.set(0, 0, 0);
      posePerson(c.m, "ride", 0, 0);
    } else audio.play("close", 0.7);
    g.ui.setWay(c.at, c.to);
    const named = toKey(c.to),
      k = L[named] && audio.has(g.talk.person(c).vc, named) ? named : "rd_go",
      [np] = g.talk.line(c, L[k], k);
    g.ui.say(g.talk.who(c), np, `To ${c.to}, please.`);
    c.chat = 12 + R() * 10;
  }
  out() {
    const { g, c } = this,
      v = c?.v;
    if (!v) return;
    c.m.removeFromParent();
    const o = { x: v.x - Math.cos(v.yaw) * (v.s.W / 2 + 0.8), z: v.z + Math.sin(v.yaw) * (v.s.W / 2 + 0.8) };
    g.w.push(o, 0.3, v.y + 0.3);
    Object.assign(c, o, { y: g.w.surface(o.x, o.z, v.y + 1), yaw: v.yaw + Math.PI / 2, v: 0 });
    c.m.position.set(c.x, c.y, c.z);
    c.m.rotation.set(0, c.yaw, 0);
    g.scene.add(c.m);
  }
  arrive() {
    const { g, c } = this,
      { v } = c,
      T = g.talk,
      exact = hyp(c.at[0] - v.x, c.at[1] - v.z) < 5,
      smooth = v.hp > c.hp - 4,
      won = fareOf({ metres: c.metres, left: c.left / c.limit, smooth, exact, lucky: c.lucky, streak: this.streak });
    this.pot += won;
    this.streak++;
    g.today.did("ride");
    audio.play("coin");
    this.out();
    this.gone.push(c);
    this.c = null;
    this.wait = 2;
    g.ui.setWay(null);
    T.open(c);
    T.they(c.lucky ? "rd_lucky" : exact && smooth ? "rd_good" : "rd_here", () =>
      T.menu([
        [
          `Take the money`,
          () => {
            T.end();
            this.cash();
          },
          rs(this.pot),
        ],
        ["One more ride", () => T.end(), `next pays ×${more(this.streak)}`],
      ]),
    );
  }
  step(dt) {
    const { g } = this,
      { p } = g;
    for (const c of [...this.gone]) {
      posePerson(c.m, "idle", g.t, 0);
      if (g.talk.o !== c && !g.inView(c)) {
        this.gone.splice(this.gone.indexOf(c), 1);
        g.events.drop(c);
      }
    }
    if (!this.on || g.talk.o) return;
    const { c } = this;
    if (p.mode === "dead") return this.lose("");
    if (g.stars()) return this.lose("Nobody rides with somebody the police are after.");
    if (g.ms.cur) return this.lose("You took another job.");
    if (!c) {
      if ((this.wait -= dt) <= 0) {
        this.wait = 1;
        this.find();
      }
      return;
    }
    if (!c.v) {
      const d = g.dist(c);
      posePerson(c.m, "idle", g.t, 0, { call4help: d < 60 && d > 6 });
      if (d > 700) {
        g.events.drop(c);
        this.c = null;
      } else if (p.mode === "veh" && !p.veh.s.boat && d < 7.5 && p.sp < 1.2) this.board(p.veh);
      return;
    }
    const { v } = c;
    c.x = v.x;
    c.z = v.z;
    c.y = v.y;
    c.left -= dt;
    if ((c.chat -= dt) < 0) {
      c.chat = 25 + R() * 20;
      if (!g.patrol.stop) g.talk.say1(c, g.talk.pick("nw1", "nw3", "nw4", "nw5", "nw6"));
    }
    if (v.dead || v.sunk || v.hp < c.hp - 30) return this.lose("“Stop! Let me out!” Your passenger has had enough.");
    if (c.left <= 0) return this.lose("Too late. Your passenger takes a tuk tuk.");
    if (g.dist(v) > 40) return this.lose("You left your passenger behind.");
    if (p.veh === v && p.sp < 1.2 && hyp(c.at[0] - v.x, c.at[1] - v.z) < 16) this.arrive();
  }
  hud() {
    if (!this.on || !this.c) return null;
    const { c } = this,
      pot = this.pot ? ` In the pot: ${rs(this.pot)}.` : "";
    return c.v
      ? { n: `Ride to ${c.to}`, t: `Drive gently and stop right on the mark.${pot}`, time: c.left }
      : { n: "Passenger waiting", t: `Stop beside them.${pot}` };
  }
}
