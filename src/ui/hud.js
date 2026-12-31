// HUD, maps, touch controls.
import { FILE } from "../engine/assets.js";
import { HEROES } from "../gameplay/outfits.js";
import { LANDMARKS } from "../gameplay/missions.js";
import { MORE_PLACES, PLACE_KINDS } from "../world/morePlaces.js";
import { metres, say } from "../world/navigation.js";
import { clamp, hyp } from "../world/world.js";
import { searchPlaces } from "./placeSearch.js";

const $ = (i) => document.getElementById(i);
// written only when it changes: the page is laid out again after every write
const shown = {},
  text = (id, to) => {
    if (shown[id] !== to) $(id).textContent = shown[id] = to;
  },
  wide = (id, to) => {
    if (shown[id] !== to) $(id).style.width = shown[id] = to;
  };
const icon = (name) => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
};
const HANDS = ["fist", "khukuri", "dart", "pistol", "rifle"];
const POINT = [0, 0]; // on the map: filled again for every dot
export class UI {
  constructor(w, mapImg) {
    this.w = w;
    this.way = null;
    this.img = mapImg;
    this.S = 0.5;
    this.sat = new Map();
    const c = (this.base = document.createElement("canvas"));
    c.width = c.height = 800;
    this.bx = 1e9;
    this.X = (x) => (x - this.bx) * this.S + 400;
    this.Z = (z) => (z - this.bz) * this.S + 400;
    this.zoom = 1;
    this.pan = null;
    this.mm = $("mini").getContext("2d");
    this.bm = $("bigmap").getContext("2d");
    const B = $("bigmap"),
      at = (e) => {
        const r = B.getBoundingClientRect(),
          v = this.view_;
        return [((e.clientX - r.left) / r.width) * v.w + v.x, ((e.clientY - r.top) / r.height) * v.h + v.z];
      },
      Z = (k, e) => {
        const v = this.view_,
          q = e ? at(e) : [v.x + v.w / 2, v.z + v.h / 2],
          z0 = this.zoom;
        this.zoom = clamp(this.zoom * k, 1, 60);
        const f = z0 / this.zoom;
        this.pan = [q[0] + (v.x + v.w / 2 - q[0]) * f, q[1] + (v.z + v.h / 2 - q[1]) * f];
        this.drawBig();
      };
    let dr = null;
    B.addEventListener("pointerdown", (e) => {
      dr = { x: e.clientX, y: e.clientY, m: 0 };
      B.setPointerCapture(e.pointerId);
    });
    B.addEventListener("pointermove", (e) => {
      if (!dr) return;
      const dx = e.clientX - dr.x,
        dy = e.clientY - dr.y;
      dr.m += Math.abs(dx) + Math.abs(dy);
      if (dr.m < 7) return;
      const r = B.getBoundingClientRect(),
        v = this.view_,
        p = [v.x + v.w / 2, v.z + v.h / 2];
      this.pan = [p[0] - (dx / r.width) * v.w, p[1] - (dy / r.height) * v.h];
      dr.x = e.clientX;
      dr.y = e.clientY;
      this.drawBig();
    });
    B.addEventListener("pointerup", (e) => {
      const d = dr;
      dr = null;
      if (!d || d.m > 7) return;
      const [x, z] = at(e);
      const near = this.way && hyp(this.way[0] - x, this.way[1] - z) < this.view_.w * 0.02;
      if (near) this.setWay(null);
      else {
        const hit = this.spots()
          .map((l) => [l, hyp(l[1] - x, l[2] - z)])
          .sort((a, b) => a[1] - b[1])[0];
        hit && hit[1] < this.view_.w * 0.012 ? this.setWay([hit[0][1], hit[0][2]], hit[0][0]) : this.setWay([x, z]);
      }
      this.drawBig();
    });
    $("find").addEventListener("input", (e) => this.find(e.target.value.trim()));
    for (const n of ["keydown", "keyup"])
      $("find").addEventListener(n, (e) => {
        if (e.key !== "Escape") e.stopPropagation();
        if (n === "keydown" && e.key === "Enter" && !e.isComposing) $("found").querySelector("button")?.click();
      });
    $("clearway").onclick = () => {
      this.setWay(null);
      this.drawBig();
    };
    B.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        Z(e.deltaY < 0 ? 1.3 : 1 / 1.3, e);
      },
      { passive: false },
    );
    $("zin").onclick = () => Z(1.7);
    $("zout").onclick = () => Z(1 / 1.7);
    $("taxi").onclick = this.ride = () => {
      const g = this.g,
        t = this.way,
        c = this.fare();
      if (!t || g.p.money < c || this.ms.cur) return;
      this.closeMap?.();
      this.fade(true);
      if (g.p.veh) g.exit();
      if (g.p.mount) g.dismount();
      setTimeout(async () => {
        try {
          await w.ensure(t[0], t[1]);
          const q = w.nearestRoad(t[0], t[1], 5, 6);
          const o = q ? { x: q.x + q.dz * (q.r.w / 2 + 1), z: q.z - q.dx * (q.r.w / 2 + 1) } : { x: t[0], z: t[1] };
          w.push(o, 0.5, w.height(o.x, o.z));
          if (w.zone(o.x, o.z) !== "chitwan") {
            this.toast("The taxi will not go there.");
            return;
          }
          Object.assign(g.p, { x: o.x, z: o.z, y: w.surface(o.x, o.z), vy: 0, kx: 0, kz: 0 });
          g.time = (g.time + this.km(t) / 45) % 24;
          g.nr = null;
          g.pay(-c, "Taxi");
          this.setWay(null);
        } finally {
          this.fade(false);
        }
      }, 350);
    };
  }
  km(t) {
    const p = this.g.p;
    return (hyp(t[0] - p.x, t[1] - p.z) / 1000) * 1.35;
  }
  fare() {
    return this.way ? Math.round((150 + this.km(this.way) * 55) / 10) * 10 : 0;
  }
  roads(g, X, Z, k, v, thin) {
    // draw the road net in a window
    const { w } = this,
      col = ["#ffc93c", "#ffe9b0", "#ffe9b0", "#e8ecea", "#c9d1cf", "#b79d7a", "#a9b8a4"],
      wd = [14, 9, 8, 5.4, 4, 2.6, 2];
    g.lineCap = g.lineJoin = "round";
    for (let q = thin; q >= 0; q--) {
      g.strokeStyle = col[q];
      g.lineWidth = Math.max(q < 2 ? 1.6 : 0.7, wd[q] * k);
      g.globalAlpha = q > 2 ? 0.75 : 1;
      g.beginPath();
      for (const r of w.roads) {
        if (r.kind !== q || Math.abs(r.mx - v[0]) > v[2] + r.len / 2 || Math.abs(r.mz - v[1]) > v[3] + r.len / 2)
          continue;
        const p = r.p,
          st = k < 0.02 && p.length > 12 ? 6 : 2;
        g.moveTo(X(p[0]), Z(p[1]));
        for (let i = st; i < p.length; i += st) g.lineTo(X(p[i]), Z(p[i + 1]));
        g.lineTo(X(p.at(-2)), Z(p.at(-1)));
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  local(x, z) {
    // the picture under the round-the-corner map, redrawn every few hundred metres
    if (hyp(x - this.bx, z - this.bz) < 200 && this.nr === this.w.roads.length) return;
    this.nr = this.w.roads.length;
    this.bx = x;
    this.bz = z;
    const { w, S, X, Z } = this,
      g = this.base.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#1c3533";
    g.fillRect(0, 0, 800, 800);
    const C = { 1: "#1a4030", 2: "#1f4a34", 3: "#4d4a2c", 7: "#2f7fa8", 6: "#5d5a4e", 4: "#26413a", 10: "#33403c" },
      x0 = Math.floor((x - 800) / 16) * 16,
      z0 = Math.floor((z - 800) / 16) * 16;
    for (let b = 0; b < 101; b++)
      for (let a = 0; a < 101; a++) {
        const c = C[w.cls(x0 + a * 16, z0 + b * 16)];
        if (c) {
          g.fillStyle = c;
          g.fillRect(X(x0 + a * 16 - 8), Z(z0 + b * 16 - 8), 16 * S + 0.6, 16 * S + 0.6);
        }
      }
    g.strokeStyle = "#4fc3f7";
    for (const o of w.water) {
      if (Math.abs(o.p[0] - x) > 9e3 || Math.abs(o.p[1] - z) > 9e3) continue;
      g.lineWidth = o.canal && o.hw > 2 ? 4 : 1.4;
      g.beginPath();
      for (let i = 0; i < o.p.length; i += 2) g.lineTo(X(o.p[i]), Z(o.p[i + 1]));
      g.stroke();
    }
    this.roads(g, X, Z, S, [x, z, 900, 900], 6);
    g.fillStyle = "rgba(20,20,24,.62)";
    g.strokeStyle = "#e5392f";
    g.lineWidth = 5;
    g.beginPath();
    const D = w.district;
    for (let i = 0; i < D.length; i += 2) g.lineTo(X(D[i]), Z(D[i + 1]));
    g.closePath();
    g.stroke();
  }
  names(c, X, Z, s, v) {
    // street names along the streets once there is room for them
    if (s < 0.22) return;
    const used = [];
    c.font = "600 15px Mukta,'Noto Sans Devanagari',sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const r of [...this.w.roads]
      .filter((r) => r.name && r.kind < 5 && Math.abs(r.mx - v[0]) < v[2] && Math.abs(r.mz - v[1]) < v[3])
      .sort((a, b) => a.kind - b.kind || b.len - a.len)) {
      const tw = c.measureText(r.name).width;
      if (r.len * s < tw * 0.8) continue;
      const x = X(r.mx),
        y = Z(r.mz);
      if (used.some((u) => (u[2] === r.name ? hyp(u[0] - x, u[1] - y) < 420 : hyp(u[0] - x, u[1] - y) < 60))) continue;
      used.push([x, y, r.name]);
      const q = this.w.along(r, r.len / 2);
      let a = Math.atan2(q.dz, q.dx);
      if (a > Math.PI / 2) a -= Math.PI;
      if (a < -Math.PI / 2) a += Math.PI;
      c.save();
      c.translate(X(q.x), Z(q.z));
      c.rotate(a);
      c.lineWidth = 4;
      c.strokeStyle = "rgba(8,24,24,.85)";
      c.strokeText(r.name, 0, 0);
      c.fillStyle = "#fff";
      c.fillText(r.name, 0, 0);
      c.restore();
    }
  }
  toast(t) {
    for (const c of [...$("toasts").children]) if (c.textContent === t) c.remove();
    const d = document.createElement("div");
    d.textContent = t;
    $("toasts").prepend(d);
    while ($("toasts").children.length > 3) $("toasts").lastChild.remove();
    setTimeout(() => d.classList.add("out"), 5200);
    setTimeout(() => d.remove(), 5800);
  }
  /**
   * Something to choose. `list` = [{ n, sub, tag, icon, colour, facts, off }], `pick(i)` gets the choice.
   * as: "rows", "tiles" or "colours". stage: what the camera shows meanwhile (stage.js). look(i): the choice under the mouse
   * or the keys, to show it before it is taken. ok: the words on the button that takes it; without them a click takes it at once.
   * start: chosen from the beginning. next: another menu follows, the picture stays.
   */
  menu(title, sub, list, pick, { as = "rows", stage, look, ok, start = 0, next } = {}) {
    $("gt").textContent = title;
    $("gs").textContent = sub;
    const L = $("gcars"),
      take = (i) => {
        if (!next) this.closeGarage();
        pick(i);
      };
    let chosen = ok ? start : -1;
    const open = () => $("garage").classList.contains("on"); // the mouse also "leaves" a menu that closes under it
    const show = (i) => {
        if (i < 0 || list[i].off === true) return;
        this.facts(list[i].facts);
        look?.(i);
      },
      choose = (i) => {
        chosen = i;
        [...L.children].forEach((b, k) => b.setAttribute("aria-pressed", k === i));
        $("gok").textContent = typeof ok === "function" ? ok(i) : ok;
        $("gok").disabled = !!list[i]?.off;
        show(i);
      };
    L.className = as;
    L.replaceChildren(
      ...list.map((m, i) => {
        const b = document.createElement("button"),
          a = document.createElement("span"),
          c = document.createElement("b");
        if (m.icon) b.append(icon(m.icon));
        if (m.colour) b.style.setProperty("--colour", m.colour);
        a.textContent = m.n;
        if (m.sub) {
          const s = document.createElement("small");
          s.textContent = m.sub;
          a.append(s);
        }
        c.textContent = m.tag || "";
        b.append(a, c);
        b.classList.toggle("off", !!m.off);
        b.disabled = !!m.off && !ok;
        // the mouse and a finger choose, and the button below takes it. Enter and the gamepad (detail 0) take what they stand on
        b.onclick = (e) => (!ok || (!e.detail && chosen === i && !m.off) ? take(i) : choose(i));
        b.onpointerenter = (e) => e.pointerType === "mouse" && !b.disabled && open() && show(i);
        b.onfocus = () => (ok ? choose(i) : show(i));
        return b;
      }),
    );
    L.onpointerleave = () => open() && show(chosen);
    $("gok").hidden = !ok || !list.length;
    $("gok").onclick = () => take(chosen);
    this.facts();
    if (ok && list.length) choose(chosen);
    $("garage").classList.add("on");
    $("garage").classList.toggle("live", !!stage);
    document.body.classList.add("choosing");
    this.onGarage?.(true);
    if (stage) {
      this.stage.measure($("garage").firstElementChild);
      this.stage.open(stage);
    }
    (L.children[Math.max(0, chosen)] || $("gclose")).focus({ preventScroll: true });
  }
  /** Numbers of what is chosen, as bars: [name, value in words, 0 to 1]. */
  facts(rows) {
    const box = $("gfacts");
    box.hidden = !rows;
    if (!rows) return;
    while (box.children.length < rows.length * 2) {
      const value = document.createElement("dd");
      value.append(document.createElement("i"), document.createElement("span"));
      box.append(document.createElement("dt"), value);
    }
    rows.forEach(([name, words, share], i) => {
      box.children[i * 2].textContent = name;
      const { firstChild: bar, lastChild: text } = box.children[i * 2 + 1];
      bar.style.setProperty("--full", clamp(share, 0.04, 1));
      text.textContent = words;
    });
  }
  closeGarage() {
    $("garage").classList.remove("on");
    document.body.classList.remove("choosing");
    this.stage?.close();
    this.onGarage?.(false);
  }
  fade(on) {
    $("fade").classList.toggle("on", on);
  }
  place(n) {
    this.inside = n;
  }
  big(t, s = "") {
    $("big").className = t ? "on " + (t === "PASSED" ? "good" : "bad") : "";
    if (t) {
      $("bigt").textContent = t;
      $("bigs").textContent = s;
    }
  }
  say(name, np, en, sec = 3.4) {
    const d = $("say");
    d.replaceChildren(
      Object.assign(document.createElement("b"), { textContent: name }),
      ` ${np} `,
      Object.assign(document.createElement("small"), { textContent: en }),
    );
    d.hidden = false;
    clearTimeout(this.sayT);
    this.sayT = setTimeout(() => (d.hidden = true), sec * 1000);
  }
  cash(n, why) {
    (this.ledger ||= []).push([n, why]);
    if (this.ledger.length > 30) this.ledger.shift();
    const d = $("cashfx");
    d.textContent = `${n < 0 ? "−" : "+"} रु ${Math.abs(n)}${why ? "  " + why : ""}`;
    d.className = n < 0 ? "neg" : "";
    void d.offsetWidth;
    d.classList.add("go");
  }
  stars(n) {
    [...$("stars").children].forEach((e, i) => e.classList.toggle("on", i < n));
    $("stars").classList.toggle("any", n > 0);
  }
  hurt(k) {
    const h = $("hurt");
    h.style.transition = "none";
    h.style.opacity = 0.3 + k * 0.6;
    void h.offsetWidth;
    h.style.transition = "opacity .9s";
    h.style.opacity = 0;
  }
  frame(g, ms, dt) {
    const p = g.p,
      w = this.w;
    this.n = (this.n | 0) + 1;
    if ((this.wait = (this.wait || 0) - dt) <= 0) {
      this.wait = 0.08; // the eye reads no faster, and every change costs layout
      wide("hp", Math.round(p.hp) + "%");
      wide("st", Math.round(p.stam) + "%");
      $("hp").parentNode.classList.toggle("low", p.hp < 30);
      $("hp").parentNode.classList.toggle("full", p.hp > 99.5);
      $("st").parentNode.classList.toggle("full", p.stam > 99.5);
      text("money", "रु " + Math.round(p.money).toLocaleString("en-IN"));
      const h = g.time | 0,
        m = ((g.time % 1) * 60) | 0;
      text("time", `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`);
      text(
        "wept",
        (g.input.auto ? "Running on · " : "") +
          ["Fists", "Khukuri", `Dart rifle  ${p.darts}`, `Pistol  ${p.ammo}`, `Ranger rifle  ${p.rounds || 0}`][
            p.weapon
          ],
      );
      if (shown.wepi !== p.weapon) $("wepi").setAttribute("href", `#i-${HANDS[(shown.wepi = p.weapon)]}`);
      const v = p.veh,
        a = p.mount;
      text("spd", v ? `${Math.round(Math.abs(v.v) * 3.6)}` : a ? a.s.n : "");
      if (v) {
        const turned = `${Math.round(clamp(Math.abs(v.v) / v.s.max, 0, 1) * 100)} 200`;
        if (shown.dial !== turned) $("dial").style.strokeDasharray = shown.dial = turned;
      }
      $("veh").classList.toggle("beast", !v);
      $("spd").classList.toggle("fast", !!v && g.patrol.over);
      wide("dmg", v ? clamp((v.hp / v.s.hp) * 100, 0, 100) + "%" : a ? clamp(100 - a.temper, 0, 100) + "%" : 0);
      $("veh").classList.toggle("on", !!(v || a));
      text("dl", a ? (a.s.tame ? "tame" : "temper") : "condition");
      $("cross").classList.toggle("on", p.weapon > 1 && !v && p.mode !== "dead");
      const q = g.prompt();
      $("prompt").classList.toggle("on", !!q);
      {
        const t = g.talk.near();
        $("pr2").classList.toggle("on", !!t);
        if (t) text("ptext2", `Talk to ${g.talk.who(t).split(" ").slice(0, 2).join(" ")}`);
        $("cross").classList.toggle("hit", !!g.mark && g.p.aim > 0);
      }
      if (q) text("ptext", q);
      const M = ms.hud() || g.rides.hud() || g.close.hud();
      $("job").classList.toggle("on", !!M);
      if (M) {
        text("jobn", M.n);
        text("jobt", M.t);
        text(
          "jobc",
          M.time != null
            ? `${Math.floor(M.time / 60)}:${String(Math.floor(M.time % 60)).padStart(2, "0")}`
            : M.prog != null
              ? `${Math.round(M.prog * 100)}%`
              : "",
        );
      }
    }
    if (this.n % 40 === 0 || !this.loc) {
      const wd = w.wardAt(p.x, p.z),
        r = w.nearestRoad(p.x, p.z, 4),
        dk = w.deckAt(p.x, p.z),
        street =
          dk && dk.r === w.bridge && p.y > w.height(p.x, p.z) + 2 ? "Narayani Bridge" : r && r.d < 25 && r.r.name,
        near = [
          ...LANDMARKS.map((l) => [l[0], l[1], l[2], 90]),
          ...MORE_PLACES.map((l) => [l[0], l[1], l[2], 90]),
          ...w.places.map((l) => [l.name, l.x, l.z, l.kind === "chowk" ? 90 : 450]),
        ].find((l) => hyp(l[1] - p.x, l[2] - p.z) < l[3])?.[0],
        town = w.townAt(p.x, p.z),
        park = w.inPark(p.x, p.z),
        // the street comes first; what stands beside it goes on the line below
        t = street || near || (park ? "Chitwan National Park" : town || "Chitwan"),
        area = wd ? `Bharatpur-${wd}, Chitwan` : park ? "National Park" : town ? `${town}, Chitwan` : "Chitwan",
        s = near && near !== t ? `${near}. ${area}` : area;
      if (t + s !== this.loc) {
        this.loc = t + s;
        text("loc", t);
        text("ward", s);
      }
    }
    const tg = ms.target() || this.way;
    this.g = g;
    this.ms = ms;
    this.rt = (this.rt || 0) - dt;
    if (this.rt <= 0) {
      const N = g.nav;
      N.step(g, tg, 0.12 - this.rt);
      this.rt = 0.12;
      if (this.way && !ms.target() && hyp(this.way[0] - p.x, this.way[1] - p.z) < (p.veh ? 16 : 7)) {
        this.toast(`You have arrived${this.wayName ? ` at ${this.wayName}` : ""}.`);
        this.setWay(null);
      }
      this.card(N, tg);
    }
    this.pin(g, tg);
    g.nav.frame(g.t);
    this.md = (this.md || 0) - dt;
    if (this.md <= 0) {
      this.md = 0.06;
      this.drawMini(g, ms, tg);
    } // 13 times a second is plenty for a map
  }
  setWay(t, name = "") {
    this.way = t;
    this.wayName = name;
  }
  card(N, tg) {
    const c = $("nav"),
      on = !!(tg && N.left !== undefined);
    c.classList.toggle("on", on);
    if (!on) return;
    const t = N.next,
      d = t ? t.s - N.d : N.left,
      R = N.R;
    text("navd", R ? metres(d) : metres(N.left));
    text(
      "navt",
      !R ? "Head for the marker" : t ? `${say(t.d)}${t.name ? ` onto ${t.name}` : ""}` : "Straight on to the marker",
    );
    text("nave", `${metres(N.left)} left, about ${Math.max(1, Math.round(N.eta / 60))} min`);
    $("nava").style.transform = `rotate(${t && R ? clamp(-t.d, -2.7, 2.7) : 0}rad)`;
    c.classList.toggle("soon", !!t && d < 70);
  }
  pin(g, tg) {
    const e = $("pin");
    if (!tg || g.places.room || g.p.mode === "dead") {
      if (this.pinOn) {
        e.hidden = true;
        this.pinOn = 0;
      }
      return;
    }
    const cam = g.view.cam,
      v = (this.pv ||= cam.position.clone()),
      D = hyp(tg[0] - g.p.x, tg[1] - g.p.z);
    v.set(tg[0], this.w.surface(tg[0], tg[1], 1e4) + 2.6 + Math.min(16, D * 0.03), tg[1]).project(cam);
    const W = innerWidth,
      H = innerHeight,
      back = v.z > 1;
    let x = v.x,
      y = v.y;
    if (back) {
      x = -x;
      y = -1;
    }
    const m = 1 - 70 / W,
      out = back || Math.abs(x) > m || y > 0.84 || y < -0.55;
    if (out) {
      x = clamp(back ? Math.sign(x || 1) * Math.max(Math.abs(x), m) : x, -m, m);
      y = clamp(y, -0.35, 0.8);
    }
    e.hidden = D < 9;
    this.pinOn = 1;
    const X = Math.round((x + 1) * W), // half pixels
      Y = Math.round((1 - y) * H);
    if (X !== this.pinX || Y !== this.pinY)
      e.style.transform = `translate(${(this.pinX = X) / 2}px,${(this.pinY = Y) / 2}px) translate(-50%,-100%)`;
    if ((this.n | 0) % 12 === 0) text("pind", metres(D));
  }
  spots() {
    const g = this.g,
      L = [];
    if (this.w.home) {
      const h = this.w.home.at(5.4, 20);
      L.push(["Home", h[0], h[1], `${HEROES[g.p.who].n} Niwas, your house`]);
    }
    for (const l of [...LANDMARKS, ...MORE_PLACES]) L.push([l[0], l[1], l[2], l[3] || "Landmark"]);
    for (const p of this.w.places) L.push([p.name, p.x, p.z, PLACE_KINDS[p.kind], p.nepali]);
    for (const q of g.places.list)
      L.push([
        q.n,
        q.x + q.dx * 2,
        q.z + q.dz * 2,
        {
          eat: "Restaurant",
          clothes: "Clothes shop",
          bikes: "Bike showroom",
          cars: "Car showroom",
        }[q.k] || "Place",
      ]);
    return L;
  }
  find(q) {
    const g = this.g,
      near = (k, n) => {
        const b = g.places.list.filter((p) => p.k === k).sort((a, b) => g.dist(a) - g.dist(b))[0];
        return b && [n, b.x + b.dx * 2, b.z + b.dz * 2, b.n];
      },
      quick = !q
        ? [
            this.spots()[0],
            near("eat", "Nearest food"),
            near("bikes", "Bike showroom"),
            near("cars", "Car showroom"),
            near("clothes", "Clothes shop"),
            ...LANDMARKS.filter((l) => /Hospital$|Park Gate|Sauraha$|Kasara|River Park/.test(l[0]))
              .slice(0, 5)
              .map((l) => [l[0], l[1], l[2], l[3]]),
          ].filter(Boolean)
        : null,
      L = quick || searchPlaces(this.spots(), q, g.p, 8);
    $("found").replaceChildren(
      ...L.map((l) => {
        const b = document.createElement("button"),
          s = document.createElement("small");
        b.textContent = l[0];
        s.textContent = `${metres(g.dist({ x: l[1], z: l[2] }))}. ${l[3]}`;
        b.append(s);
        b.onclick = () => {
          this.setWay([l[1], l[2]], l[0]);
          this.pan = [(l[1] + g.p.x) / 2, (l[2] + g.p.z) / 2];
          const span = hyp(l[1] - g.p.x, l[2] - g.p.z),
            B = this.w.box;
          this.zoom = clamp((B[1] - B[0]) / Math.max(900, span * 1.9), 1, 40);
          this.drawBig();
        };
        return b;
      }),
    );
    if (!L.length) {
      const p = document.createElement("p");
      p.textContent = "No place with that name.";
      $("found").append(p);
    }
  }
  blips(c, g, ms, pt, tg, big) {
    const dot = (x, z, col, r, sq) => {
      const [a, b] = pt(x, z);
      c.fillStyle = col;
      c.strokeStyle = "#10201f";
      c.lineWidth = 1.5;
      c.beginPath();
      sq ? c.rect(a - r, b - r, r * 2, r * 2) : c.arc(a, b, r, 0, 7);
      c.fill();
      c.stroke();
    };
    if (big || (!ms.cur && !tg))
      for (const d of ms.defs)
        if (big || g.dist({ x: d.at[0], z: d.at[1] }) < 900)
          dot(d.at[0], d.at[1], ms.done.has(d.id) ? "#7b8f8a" : "#ff7a1a", big ? 7 : 5);
    if (this.w.home) {
      const h = this.w.home.at(0, 0),
        [a, b] = pt(h[0], h[1]),
        r = big ? 11 : 8;
      c.fillStyle = "#35d07f";
      c.strokeStyle = "#0b2320";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(a - r, b);
      c.lineTo(a, b - r);
      c.lineTo(a + r, b);
      c.lineTo(a + r * 0.7, b);
      c.lineTo(a + r * 0.7, b + r * 0.8);
      c.lineTo(a - r * 0.7, b + r * 0.8);
      c.lineTo(a - r * 0.7, b);
      c.closePath();
      c.fill();
      c.stroke();
      for (const v of g.vehicles) if (v.home?.mine && v !== g.p.veh) dot(v.x, v.z, "#35d07f", 4.5);
    }
    for (const q of g.places.list) {
      if (!big && (g.p.mode === "veh" || g.dist(q) > 110)) continue;
      if (big && this.zoom < 3) continue;
      const [a, b] = pt(q.x, q.z),
        e = q.k === "eat",
        r = big ? 7 : 5;
      if (a < 0 || b < 0 || a > c.canvas.width || b > c.canvas.height) continue;
      c.fillStyle = e ? "#ffc93c" : q.k === "clothes" ? "#e06fd0" : "#58b7ff";
      c.strokeStyle = "#10201f";
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(a, b, r, 0, 7);
      c.fill();
      c.stroke();
      c.fillStyle = "#10201f";
      c.font = `700 ${r * 1.5}px sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(e ? "F" : q.k === "clothes" ? "C" : "S", a, b + 0.5);
    }
    g.events.blip(dot);
    for (const a of g.animals)
      if (!a.dead && ["tiger", "rhino", "elephant"].includes(a.k) && (big ? a.quest : g.dist(a) < 160))
        dot(a.x, a.z, a.k === "tiger" ? "#ff4b2b" : a.k === "rhino" ? "#9aa0a6" : "#c9a8ff", 4, 1);
    for (const v of g.vehicles)
      if (v.drv === "police" && g.stars()) dot(v.x, v.z, ((g.t * 4) | 0) % 2 ? "#ff3030" : "#3f7bff", 4.5);
    for (const o of g.cops) if (!o.dead) dot(o.x, o.z, "#3f7bff", 3);
    if (tg) dot(tg[0], tg[1], "#ffd21f", big ? 8 : 6);
  }
  line(c, pt) {
    const N = this.g?.nav,
      R = N?.R;
    if (!R) return;
    const near = c === this.mm,
      w = near ? 7 : 6;
    c.lineJoin = c.lineCap = "round";
    const draw = (from, to) => {
      c.beginPath();
      let n = 0;
      for (let i = 0; i < R.p.length; i++) {
        if (R.s[i] < from - 60) continue;
        if (R.s[i] > to) break;
        const [a, b] = pt(R.p[i][0], R.p[i][1]);
        n++ ? c.lineTo(a, b) : c.moveTo(a, b);
        if (near && n > 1 && (Math.abs(a) > 1100 || Math.abs(b) > 1100)) break;
      }
      c.stroke();
    };
    c.strokeStyle = "#0b1f2a";
    c.lineWidth = w + 4;
    draw(N.d, 1e9);
    c.strokeStyle = "#38b6ff";
    c.lineWidth = w;
    draw(N.d, 1e9);
  }
  drawMini(g, ms, tg) {
    this.mk =
      (this.mk ?? 0.95) +
      (((p_) => (p_.mode === "veh" ? clamp(0.86 - Math.abs(p_.veh.v) * 0.019, 0.42, 0.86) : 1.05))(g.p) -
        (this.mk ?? 0.95)) *
        0.06;
    const k = this.mk;
    const c = this.mm,
      W = c.canvas.width,
      H = c.canvas.height,
      p = g.p,
      a = g.camYaw,
      cs = Math.cos(a),
      sn = Math.sin(a),
      cx = W / 2,
      cy = H * 0.62;
    this.local(p.x, p.z);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#16302f";
    c.fillRect(0, 0, W, H);
    c.translate(cx, cy);
    c.rotate(a);
    c.scale(k / this.S, k / this.S);
    c.translate(-this.X(p.x), -this.Z(p.z));
    c.drawImage(this.base, 0, 0);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const pt = (x, z) => {
        const dx = (x - p.x) * k,
          dz = (z - p.z) * k;
        let X = cx + dx * cs - dz * sn,
          Y = cy + dx * sn + dz * cs;
        POINT[0] = X;
        POINT[1] = Y;
        return POINT;
      },
      ed = (x, z) => {
        pt(x, z);
        POINT[0] = clamp(POINT[0], 9, W - 9);
        POINT[1] = clamp(POINT[1], 9, H - 9);
        return POINT;
      };
    this.line(c, pt);
    this.blips(c, g, ms, ed, tg);
    c.save();
    c.translate(cx, cy);
    c.rotate(a - p.yaw + Math.PI);
    c.fillStyle = "#fff";
    c.strokeStyle = "#0d2423";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, -11);
    c.lineTo(8, 9);
    c.lineTo(0, 4);
    c.lineTo(-8, 9);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
    const [nx, ny] = [clamp(cx + sn * 999, 12, W - 12), clamp(cy - cs * 999, 12, H - 12)];
    c.fillStyle = "#fff";
    c.font = "700 15px Mukta,sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("N", nx, ny);
  }
  toggleMap(g, ms) {
    const o = $("map").classList.toggle("on");
    this.g = g;
    this.ms = ms;
    if (o) {
      this.pan = [g.p.x, g.p.z];
      if (this.zoom < 4) this.zoom = 9;
      document.exitPointerLock?.();
      $("jobs").replaceChildren(
        ...ms.defs.map((d) => {
          const b = document.createElement("button"),
            s = document.createElement("small");
          b.textContent = d.n;
          s.textContent = ms.done.has(d.id) ? "Done. Replay any time." : `रु ${d.pay}. ${d.d}`;
          b.append(s);
          b.onclick = () => {
            this.setWay([...d.at], d.n);
            this.drawBig();
          };
          return b;
        }),
      );
      $("find").value = "";
      this.find("");
      this.drawBig();
    }
    return o;
  }
  drawBig() {
    const c = this.bm,
      W = (c.canvas.width = (c.canvas.clientWidth * 1.5) | 0),
      H = (c.canvas.height = (c.canvas.clientHeight * 1.5) | 0),
      { w, g } = this;
    if (!W) return;
    const [X0, X1, Y0, Y1] = w.box,
      bw = X1 - X0,
      bh = Y1 - Y0,
      s = Math.min(W / (bw * 0.94), H / (bh * 0.94)) * this.zoom,
      vw = W / s,
      vh = H / s,
      mid = this.pan || (this.zoom > 1 ? [g.p.x, g.p.z] : [(X0 + X1) / 2, -(Y0 + Y1) / 2]),
      lim = (v, a, b, h) => (b - a <= h * 2 ? (a + b) / 2 : clamp(v, a + h, b - h)),
      cx = lim(mid[0], X0, X1, vw / 2),
      cz = lim(mid[1], -Y1, -Y0, vh / 2),
      v = (this.view_ = { x: cx - vw / 2, z: cz - vh / 2, w: vw, h: vh });
    this.pan = [cx, cz];
    const pt = (x, z) => [(x - v.x) * s, (z - v.z) * s],
      X = (x) => (x - v.x) * s,
      Z = (z) => (z - v.z) * s;
    {
      const b = $("taxi"),
        f = this.fare();
      b.hidden = !this.way;
      b.disabled = !!this.ms.cur || this.g.p.money < f || this.g.stars() > 0;
      b.textContent = this.way
        ? `Taxi there · ${this.km(this.way).toFixed(0)} km · रु ${f.toLocaleString("en-IN")}`
        : "";
    }
    c.fillStyle = "#0d2423";
    c.fillRect(0, 0, W, H);
    c.drawImage(this.img, X(X0), Z(-Y1), bw * s, bh * s);
    if (s > 0.045)
      for (const k of w.W.regions) {
        const [i, j] = k.split("_").map(Number),
          x = i * 8192,
          z = -(j + 1) * 8192;
        if (x > v.x + vw || x + 8192 < v.x || z > v.z + vh || z + 8192 < v.z) continue;
        let m = this.sat.get(k);
        if (!m) {
          m = new Image();
          m.onload = () => $("map").classList.contains("on") && this.drawBig();
          m.src = FILE(`map/color/${k}.jpg`);
          this.sat.set(k, m);
          if (this.sat.size > 9) this.sat.delete(this.sat.keys().next().value);
        }
        if (m.complete && m.naturalWidth) c.drawImage(m, X(x), Z(z), 8192 * s + 1, 8192 * s + 1);
      }
    c.fillStyle = "rgba(14,34,34,.42)";
    c.fillRect(0, 0, W, H);
    const ring = (p) => {
      for (let i = 0; i < p.length; i += 2) i ? c.lineTo(X(p[i]), Z(p[i + 1])) : c.moveTo(X(p[0]), Z(p[1]));
      c.closePath();
    };
    c.beginPath();
    c.rect(0, 0, W, H);
    ring(w.district);
    c.fillStyle = "rgba(6,16,18,.62)";
    c.fill("evenodd");
    c.beginPath();
    ring(w.parkRing);
    c.fillStyle = "rgba(70,170,90,.13)";
    c.fill();
    c.strokeStyle = "rgba(130,220,130,.7)";
    c.lineWidth = 2;
    c.stroke();
    this.roads(c, X, Z, s, [cx, cz, vw / 2, vh / 2], s > 0.11 ? 6 : s > 0.05 ? 3 : 2);
    c.beginPath();
    ring(w.district);
    c.strokeStyle = "#e5392f";
    c.lineWidth = 3;
    c.stroke();
    c.setLineDash([10, 8]);
    c.strokeStyle = "rgba(255,255,255,.4)";
    c.lineWidth = 1.5;
    for (const t of w.towns) {
      c.beginPath();
      ring(t.p);
      c.stroke();
    }
    c.setLineDash([]);
    g.nav.step(g, this.ms.target() || this.way, 0.2);
    this.line(c, pt);
    $("clearway").hidden = !this.way;
    this.names(c, X, Z, s, [cx, cz, vw / 2, vh / 2]);
    c.textAlign = "left";
    c.textBaseline = "middle";
    this.blips(c, g, this.ms, pt, this.ms.target() || this.way, 1);
    const used = [],
      mark = (name, px, pz, colour, r) => {
        const [x, y] = pt(px, pz);
        if (x < -50 || y < 0 || x > W || y > H) return;
        const tw = c.measureText(name).width;
        c.fillStyle = colour;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
        if (used.some((u) => x < u[0] + u[2] + 14 && x + tw + 14 > u[0] && Math.abs(y - u[1]) < 19)) return;
        used.push([x, y, tw]);
        c.lineWidth = 4;
        c.strokeStyle = "rgba(8,24,24,.85)";
        c.strokeText(name, x + 8, y);
        c.fillText(name, x + 8, y);
      };
    c.font = "600 17px Mukta,sans-serif";
    for (const l of LANDMARKS) mark(l[0], l[1], l[2], this.ms.found.has(l[0]) ? "#ffd21f" : "#fff", 4);
    c.font = "700 24px Mukta,sans-serif";
    c.textAlign = "center";
    c.fillStyle = "rgba(170,240,170,.9)";
    const [px, py] = pt(-6000, 19500);
    if (this.zoom < 6) c.fillText("CHITWAN NATIONAL PARK", px, py);
    const [x, y] = pt(g.p.x, g.p.z);
    c.save();
    c.translate(x, y);
    c.rotate(-g.p.yaw + Math.PI);
    c.fillStyle = "#fff";
    c.strokeStyle = "#0d2423";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, -14);
    c.lineTo(10, 11);
    c.lineTo(0, 5);
    c.lineTo(-10, 11);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
  }
}
