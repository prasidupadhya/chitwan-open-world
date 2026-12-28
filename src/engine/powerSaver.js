// Keeps the laptop cool. It times the work of the graphics chip itself and holds it to a share of each second: first a little less sharp, then fewer pictures a second.
import { clamp } from "../world/world.js";
export class Cool {
  constructor(R, dprMax) {
    this.gl = R.getContext();
    this.x = this.gl.getExtension("EXT_disjoint_timer_query_webgl2");
    this.q = [];
    this.gpu = null;
    this.cpu = 0;
    this.iv = [];
    this.rr = 60;
    this.F = [60, 30];
    this.i = 1;
    this.scale = 1;
    this.t = 0;
    this.seen = performance.now();
    this.dprMax = dprMax;
    const f = () => {
      this.seen = performance.now();
    };
    for (const e of ["keydown", "mousemove", "mousedown", "touchstart", "touchmove", "wheel"])
      addEventListener(e, f, { passive: true });
  }
  tick(t) {
    const d = t - (this.rt || t);
    this.rt = t;
    if (d > 3 && d < 50) {
      this.iv.push(d);
      if (this.iv.length > 90) {
        const s = this.iv.sort((a, b) => a - b),
          r = 1000 / s[(s.length * 0.3) | 0];
        this.iv = [];
        const rr = [60, 75, 90, 100, 120, 144, 165, 240].reduce((a, b) => (Math.abs(b - r) < Math.abs(a - r) ? b : a));
        if (rr !== this.rr) {
          this.rr = rr;
          this.F = [];
          for (let n = 1; n < 9; n++) {
            const f = rr / n;
            if (f < 62 && f > 29) this.F.push(f);
          }
          this.i = this.F.length - 1;
        }
      }
    }
  } // even steps of the screen's own rate, so the motion stays smooth
  begin() {
    if (!this.x || this.on || this.q.length > 3 || (this.n = (this.n | 0) + 1) % 7) return;
    this.on = this.gl.createQuery();
    this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, this.on);
  }
  end(ms) {
    this.cpu += (ms - this.cpu) * 0.05;
    const g = this.gl;
    if (this.on) {
      g.endQuery(this.x.TIME_ELAPSED_EXT);
      this.q.push(this.on);
      this.on = null;
    }
    while (this.q.length && g.getQueryParameter(this.q[0], g.QUERY_RESULT_AVAILABLE)) {
      const q = this.q.shift(),
        v = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6;
      g.deleteQuery(q);
      if (!g.getParameter(this.x.GPU_DISJOINT_EXT) && v > 0.05 && v < 400)
        this.gpu = this.gpu === null ? v : this.gpu + (v - this.gpu) * 0.2;
    }
  }
  get work() {
    return this.gpu === null ? null : this.gpu + this.cpu * 0.4;
  }
  get fps() {
    return this.F[this.i];
  }
  get duty() {
    return this.work === null ? null : (this.work * this.fps) / 1000;
  }
  judge(dt, battery) {
    if ((this.t += dt) < 1.6) return false;
    this.t = 0;
    const W = this.work,
      lim = battery ? 0.26 : 0.42;
    if (W === null) {
      this.i = this.F.length - 1;
      return false;
    }
    const s0 = this.scale;
    if ((W * this.fps) / 1000 > lim * 1.1) {
      if (this.scale > 0.8) this.scale = Math.max(0.8, this.scale * 0.92);
      else if (this.i < this.F.length - 1) this.i++;
      else this.scale = Math.max(0.62, this.scale * 0.94);
    } else if (this.scale < 1 && (W * this.fps) / 1000 < lim * 0.72) this.scale = Math.min(1, this.scale * 1.05);
    else if (this.i > 0 && this.scale > 0.95 && (W * this.F[this.i - 1]) / 1000 < lim * 0.96) this.i--;
    return this.scale !== s0;
  }
  // nobody touches anything, or the window is behind another one: the picture idles
  rest(t, still) {
    return !document.hasFocus() ? 12 : still && t - this.seen > 45000 ? 15 : 0;
  }
  get text() {
    const d = this.duty;
    return (
      (d === null ? "" : `Graphics chip ${Math.round(clamp(d, 0, 1) * 100)} % busy, `) +
      `${Math.round(this.fps)} pictures a second`
    );
  }
}
