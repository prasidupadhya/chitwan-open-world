// Three small tasks for every day, and a reward for doing all of them.
import { hyp } from "../world/world.js";

export const TASKS = {
  ride: ["Bring 3 passengers where they want to go", 3],
  place: ["Find a place you have not been to", 1],
  job: ["Pass any job", 1],
  close: ["Pass 4 vehicles very close, one after the other", 4],
  km: ["Drive 4 km without an accident", 4000],
  food: ["Eat something in town", 1],
  talk: ["Talk to 3 people", 3],
  walk: ["Walk or run 1 km", 1000],
};
const EACH = 3000,
  ALL = 10000;

/** The three tasks of a day: never the same three two days in a row. */
export const tasksOf = (day) => {
  const L = Object.keys(TASKS);
  return [0, 1, 2].map((i) => L[(day * 3 + i) % L.length]);
};

export class Today {
  constructor(g, saved) {
    this.g = g;
    this.day = saved?.day || 0;
    this.list = tasksOf(this.day).map((id) => ({ id, n: saved?.n?.[id] || 0 }));
    this.dayN = g.dayN || 0;
  }
  saved() {
    return { day: this.day, n: Object.fromEntries(this.list.map((t) => [t.id, t.n])) };
  }
  done(t) {
    return t.n >= TASKS[t.id][1];
  }
  /** best: n is the most you reached at once, not one more */
  did(id, n = 1, best = false) {
    const { g } = this,
      t = this.list.find((t) => t.id === id);
    if (!t || this.done(t)) return;
    t.n = best ? Math.max(t.n, n) : t.n + n;
    if (!this.done(t)) return;
    const left = this.list.filter((t) => !this.done(t)).length;
    g.pay(EACH + (left ? 0 : ALL), left ? "Task of the day" : "All tasks of the day");
    g.ui.toast(
      left
        ? `Done: ${TASKS[id][0]}. ${left} more for a bonus of रु ${ALL}.`
        : "All three tasks of the day are done. There are new ones tomorrow.",
    );
    g.ui.save?.();
  }
  step() {
    const { g } = this,
      { p } = g;
    if ((g.dayN || 0) !== this.dayN) {
      this.dayN = g.dayN || 0;
      this.day++;
      this.list = tasksOf(this.day).map((id) => ({ id, n: 0 }));
      g.ui.toast("A new day. Your phone has three new tasks for you.");
    }
    const at = this.at || p,
      d = hyp(p.x - at.x, p.z - at.z);
    this.at = { x: p.x, z: p.z };
    if (d > 15 || p.mode === "dead" || g.places.room) return; // a taxi or a door
    if (p.mode === "foot") {
      if (!p.mount) this.did("walk", d);
      return;
    }
    const v = p.veh,
      t = this.list.find((t) => t.id === "km");
    if (t && !this.done(t) && this.v === v && v.hp < this.hp - 3) t.n = 0;
    this.v = v;
    this.hp = v.hp;
    if (!v.s.boat) this.did("km", d);
  }
}
