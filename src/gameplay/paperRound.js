// The morning paper: a red BMX, a bag of rolled newspapers and the real houses around your own street.
import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { angDiff, clamp, hyp } from "../world/world.js";

const R = Math.random,
  geo = new THREE.CylinderGeometry(0.026, 0.026, 0.27, 10).rotateZ(Math.PI / 2),
  mat = () =>
    new THREE.MeshStandardMaterial({
      roughness: 0.9,
      map: (() => {
        const c = document.createElement("canvas");
        c.width = 128;
        c.height = 64;
        const g = c.getContext("2d");
        g.fillStyle = "#e9e6dc";
        g.fillRect(0, 0, 128, 64);
        g.fillStyle = "#33353a";
        g.font = "bold 15px 'Noto Sans Devanagari',sans-serif";
        g.fillText("नारायणी दैनिक", 8, 16);
        for (let y = 24; y < 62; y += 4)
          (g.fillRect(6 + (y % 3), y, 50 + ((y * 7) % 12), 1.4), g.fillRect(70, y, 48 - ((y * 5) % 14), 1.4));
        g.fillStyle = "#b3231b";
        g.fillRect(60, 0, 7, 64);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      })(),
    });
let M;
export class Papers {
  constructor(g) {
    this.g = g;
    this.L = [];
    this.cd = 0;
    this.aim = null;
    this.left = Infinity;
  }
  fire() {
    const { g } = this,
      p = g.p,
      v = p.veh;
    if (p.mode !== "veh" || v?.k !== "bmx") return false;
    if (this.cd > 0) return true;
    if (this.left <= 0) {
      g.ui.toast("The bag is empty.");
      this.cd = 1;
      return true;
    }
    this.cd = 0.55;
    this.left--;
    const m = new THREE.Mesh(geo, (M ||= mat()));
    m.castShadow = true;
    const o = { m, x: p.x, y: p.y + 1.25, z: p.z, t: 0, sx: 9 + R() * 5, landed: 0 },
      vx = Math.sin(v.yaw) * v.v,
      vz = Math.cos(v.yaw) * v.v,
      a = this.aim,
      d = a ? hyp(a.x - p.x, a.z - p.z) : 99;
    let tx, tz, ty;
    if (d < 19) {
      const e = 0.25 + Math.abs(v.v) * 0.09;
      tx = a.x + (R() - 0.5) * e;
      tz = a.z + (R() - 0.5) * e;
      ty = g.w.height(a.x, a.z);
    } else {
      const y = g.camYaw + Math.PI,
        s = 9;
      tx = p.x + Math.sin(y) * s;
      tz = p.z + Math.cos(y) * s;
      ty = p.y;
    }
    const T = clamp(hyp(tx - p.x, tz - p.z) / 10, 0.42, 1.5); // a throw always carries a little of the bike's own speed
    o.vx = (tx - o.x) / T + vx * 0.1;
    o.vz = (tz - o.z) / T + vz * 0.1;
    o.vy = (ty + 0.05 - o.y) / T + 4.9 * T;
    m.position.set(o.x, o.y, o.z);
    g.scene.add(m);
    this.L.push(o);
    if (this.L.length > 24) g.scene.remove(this.L.shift().m);
    v.toss = 1;
    v.tossS = angDiff(v.yaw, Math.atan2(tx - p.x, tz - p.z)) > 0 ? 1 : 0;
    audio.play("whoosh", 0.7);
    return true;
  }
  step(dt) {
    const { g } = this,
      w = g.w;
    this.cd = Math.max(0, this.cd - dt);
    const v = g.p.veh;
    if (v?.toss > 0) v.toss = Math.max(0, v.toss - dt * 2.6);
    for (const o of this.L) {
      if (o.landed) continue;
      o.t += dt;
      o.vy -= 9.81 * dt;
      const nx = o.x + o.vx * dt,
        nz = o.z + o.vz * dt;
      o.y += o.vy * dt;
      const b = w.buildingAt(nx, nz);
      if (b && o.y < b.y + b.h) {
        o.vx *= -0.22;
        o.vz *= -0.22;
        audio.play("body", 0.25);
      } else {
        o.x = nx;
        o.z = nz;
      }
      const s = w.surface(o.x, o.z, o.y + 0.4) + 0.03;
      if (o.y < s) {
        o.y = s;
        if (o.vy < -1.2) {
          o.vy *= -0.28;
          o.vx *= 0.5;
          o.vz *= 0.5;
          if (!o.hit) {
            o.hit = 1;
            audio.play("body", 0.3);
          }
        } else {
          o.landed = 1;
          o.m.rotation.set(0, o.m.rotation.y, 0);
          if (this.aim && hyp(o.x - this.aim.x, o.z - this.aim.z) < this.aim.r) this.aim.done = 1;
        }
      }
      o.m.position.set(o.x, o.y, o.z);
      if (!o.landed) o.m.rotation.set(o.t * o.sx, o.t * 3, o.t * 5);
    }
  }
  houses(n) {
    // n homes on a round trip through the real streets: not shops, close to a road, a comfortable ride apart
    const { g } = this,
      { w } = g,
      h = g.home.at(4, 30),
      H = [];
    for (const T of w.tiles.values())
      for (const L of T.chunks.values())
        for (const b of L) {
          if (b.shop || b.home || b.f > 4) continue;
          const i = b.front * 2,
            j = (i + 2) % b.p.length,
            ax = b.p[i],
            az = b.p[i + 1],
            bx = b.p[j],
            bz = b.p[j + 1],
            l = hyp(bx - ax, bz - az);
          if (l < 4) continue;
          const x = (ax + bx) / 2 - ((bz - az) / l) * 1.5,
            z = (az + bz) / 2 + ((bx - ax) / l) * 1.5,
            d = hyp(x - h.x, z - h.z);
          if (d > 620 || d < 35 || w.buildingAt(x, z)) continue;
          const q = w.nearestRoad(x, z, 6);
          if (!q || q.d > 13 || q.r.bridge) continue;
          H.push({ x, z, d, r: 4.2, a: Math.atan2(x - h.x, z - h.z) });
        }
    const out = [];
    let c = { x: h.x, z: h.z };
    for (let k = 0; k < n && H.length; k++) {
      const back = k > n / 2;
      let best = null,
        bs = 1e9;
      for (const o of H) {
        const s = hyp(o.x - c.x, o.z - c.z);
        if (s < 38 || out.some((u) => hyp(u.x - o.x, u.z - o.z) < 48)) continue;
        const v = Math.abs(s - 75) + (back ? o.d * 0.5 : -o.d * 0.12);
        if (v < bs) {
          bs = v;
          best = o;
        }
      }
      if (!best) break;
      out.push(best);
      c = best;
    }
    return out;
  }
  job() {
    const P = this,
      g = this.g;
    return {
      id: "paper",
      n: "The Morning Paper",
      at: () => {
        const q = g.home.at(-3, 25);
        return [q.x, q.z];
      },
      pay: 14000,
      d: "Eight homes around your street are waiting for the Narayani Daily. Take the red BMX and throw the paper to each door.",
      run: function* (m) {
        const q = m.snap([g.p.x, g.p.z], 4),
          r = g.w.nearestRoad(...q, 4),
          v =
            g.vehicles.find((v) => v.k === "bmx" && !v.dead && g.dist(v) < 60) ||
            g.addVehicle(
              "bmx",
              q[0] + (r?.dz || 0) * 1.4,
              q[1] - (r?.dx || 0) * 1.4,
              r ? Math.atan2(r.dx, r.dz) : 0,
              null,
            );
        v.keep = 1;
        const F = () =>
          v.dead
            ? "The BMX is wrecked."
            : P.left <= 0 && !P.L.some((o) => !o.landed) && !P.aim?.done && P.aim
              ? "No papers left."
              : null;
        P.left = 20;
        m.clean = () => {
          P.aim = null;
          P.left = Infinity;
        };
        yield {
          t: "Get on the red BMX",
          get at() {
            return [v.x, v.z];
          },
          r: 9999,
          need: () => g.p.veh === v,
          fail: F,
        };
        const H = P.houses(8);
        let i = 0;
        for (const h of H) {
          i++;
          P.aim = h;
          yield {
            t: `House ${i} of ${H.length}: ride past and click to throw. Papers left: ${P.left}`,
            at: [h.x, h.z],
            r: 7,
            far: 1,
            add: i === 1 ? 100 : 34,
            need: () => h.done,
            fail: F,
            get live() {
              return `House ${i} of ${H.length}: ride past and click to throw. Papers left: ${P.left}`;
            },
          };
          audio.play("coin");
          g.ui.toast(P.left > 8 ? "“Thank you!” Right at the door." : "Delivered.");
        }
      },
    };
  }
}
