// The live picture behind a menu. Whoever or whatever you choose stands in the world itself, and the camera moves round it:
// no second scene and no second renderer.
import * as THREE from "three";
import { outfits } from "../gameplay/outfits.js";
import { makeFolk, retire } from "../people/bodies.js";
import { clipLen } from "../people/gestures.js";
import { M as motion } from "../people/motion.js";
import { posePerson } from "../people/poses.js";
import { makeVehicle } from "../vehicles/makeVehicle.js";
import { angDiff, clamp, lerp } from "../world/world.js";

const EYE = new THREE.Vector3(); // where the camera looks
const inside = ({ x, z }, R) => Math.abs(x - R.ox) < R.w / 2 - 0.25 && z > R.oz + 0.25 && z < R.oz + R.d - 0.25;
const EASED = ["x", "y", "z", "yaw", "pitch", "tall", "wide"];
const SMALL = 760; // px: narrower than this the menu lies below the picture instead of beside it

/**
 * A shot says what to look at:
 *   x, y, z      the middle of it          tall, wide   how much must fit in the picture, m
 *   yaw, pitch   from there to the camera  free         whatever stands between them does not count
 *   step(dt, turn)  moves what is shown; `turn` is how far it was dragged round
 *   end()           puts everything back
 */
export class Stage {
  constructor(g) {
    this.g = g;
    this.shot = null;
    this.turn = this.spin = 0;
    this.covered = { side: 0, below: 0 }; // the part of the screen under the menu, 0 to 1
  }

  open(shot) {
    if (this.shot === shot) return;
    const fresh = !this.shot;
    if (this.shot) this.shot.end?.();
    this.shot = shot;
    this.turn = this.spin = 0;
    if (!fresh) return;
    this.at = {};
    for (const k of EASED) this.at[k] = shot[k];
    if (this.g.reducedMotion) return;
    this.at.tall *= 1.3; // comes in from a little further off
    this.at.wide *= 1.3;
    this.at.yaw += 0.35;
  }

  close() {
    this.shot?.end?.();
    this.shot = null;
    const { head, view } = this.g;
    head.intensity = 0;
    if (view.post) view.post.fine = 0;
  }

  drag(dx) {
    this.spin = clamp(dx * 0.5, -9, 9);
    this.turn += dx * 0.011;
  }

  step(dt) {
    const { shot, at, g } = this;
    if (!shot) return;
    motion.dt = dt;
    this.turn += this.spin * dt;
    this.spin *= Math.exp(-dt * 3.2);
    shot.step?.(dt, this.turn);
    const k = g.reducedMotion ? 1 : 1 - Math.exp(-dt * 4.2);
    for (const e of EASED) at[e] = e === "yaw" ? at.yaw + angDiff(at.yaw, shot.yaw) * k : lerp(at[e], shot[e], k);
    this.aim(dt);
  }

  aim(dt) {
    const { at, shot, g, covered } = this,
      cam = g.view.cam,
      sy = Math.sin(at.yaw),
      cy = Math.cos(at.yaw),
      cp = Math.cos(at.pitch),
      room = g.places.room,
      p = cam.position;
    const need = Math.max(
      at.tall / (2 * (1 - covered.below) * 0.9),
      at.wide / (2 * cam.aspect * (1 - covered.side) * 0.94),
    ); // half the height of the picture at that distance, m
    let half = Math.tan(((shot.fov || 34) * Math.PI) / 360),
      D = need / half;
    if (room && !shot.free)
      D *= g.clear(at.x, at.y, at.z, at.x + sy * cp * D, at.y + Math.sin(at.pitch) * D, at.z + cy * cp * D, 0.15);
    for (; ; D *= 0.95) {
      half = Math.min(need / D, 0.9); // in a small room the lens gets wider
      // the middle of the free part of the screen, not of the whole screen
      const right = covered.side * (shot.left ? -1 : 1) * half * cam.aspect * D,
        x = at.x + cy * right,
        y = at.y - covered.below * half * D,
        z = at.z - sy * right;
      p.set(x + sy * cp * D, at.y + Math.sin(at.pitch) * D, z + cy * cp * D);
      EYE.set(x, y, z);
      if (!room || D < 1 || inside(p, room)) break;
    }
    if (!room) p.y = Math.max(p.y, g.w.height(p.x, p.z) + 0.25);
    cam.up.set(0, 1, 0);
    cam.lookAt(EYE);
    cam.fov = (Math.atan(half) * 360) / Math.PI;
    cam.updateProjectionMatrix();
    g.view.gfx.focus(dt, g, D);
    if (g.view.post) g.view.post.fine = 0.85;
  }

  /** How much of the screen the open menu covers. */
  measure(panel = this.panel) {
    this.panel = panel;
    if (!panel) return;
    const r = panel.getBoundingClientRect(),
      below = innerWidth < SMALL;
    this.covered.side = below ? 0 : clamp(r.width / innerWidth, 0, 0.6);
    this.covered.below = below ? clamp(r.height / innerHeight, 0, 0.7) : 0;
  }
}

// ---------- you, trying something on or showing a gesture ----------
/** `look` = { wear, clip }: read every frame, so a menu only has to change it. */
export function yourself(g, look = {}) {
  const { p } = g,
    yaw = g.places.room ? freeSide(g, p) : p.yaw;
  let shown = null,
    t = 0;
  p.mesh.visible = true;
  return {
    x: p.x,
    y: p.y + 0.92,
    z: p.z,
    yaw,
    pitch: 0.05,
    tall: 2.05,
    wide: 1.15,
    step(dt, turn) {
      if (look.wear && look.wear !== shown) g.dress((shown = look.wear));
      t += dt;
      const m = p.mesh,
        clip = look.clip;
      if (this.was !== clip) t = 0;
      this.was = clip;
      m.position.set(p.x, p.y, p.z);
      m.rotation.set(0, yaw + turn, 0);
      m.userData.idle = "none";
      posePerson(m, "idle", (g.t += dt), 0, clip ? { clip, ct: t % (clipLen(clip) || 1) } : {});
    },
    end() {
      if (shown) g.places.dress();
      p.mesh.rotation.y = p.yaw;
    },
  };
}
/** The direction with the most room in front of you: there the camera goes. */
function freeSide(g, p) {
  const { room } = g.places;
  let best = p.yaw,
    most = -1;
  for (let i = 0; i < 16; i++) {
    const a = p.yaw + (i * Math.PI) / 8,
      s = Math.sin(a),
      c = Math.cos(a);
    let good = g.clear(p.x, p.y + 1, p.z, p.x + s * 4, p.y + 1.2, p.z + c * 4, 0.25);
    while (good > 0 && !inside({ x: p.x + s * 4 * good, z: p.z + c * 4 * good }, room)) good -= 0.05;
    for (const q of room.people) {
      const x = room.ox + q.x - p.x,
        z = room.oz + q.z - p.z,
        front = x * s + z * c;
      if (front > 0.2 && front < 4.5 && Math.abs(x * c - z * s) < 1 + front * 0.3) good -= 0.15; // somebody stands in the way
    }
    for (const [x0, z0, x1, z1, high] of room.boxes)
      for (let d = 0.8; d < 3 && high > 0.5; d += 0.4) {
        const x = p.x + s * d - room.ox,
          z = p.z + c * d - room.oz;
        if (x > x0 - 0.3 && x < x1 + 0.3 && z > z0 - 0.3 && z < z1 + 0.3) {
          good -= 0.1; // furniture
          break;
        }
      }
    if (good > most + 0.04) {
      most = good;
      best = a;
    }
  }
  return best;
}

// ---------- a vehicle that stands in a room ----------
/** `holder`: the group the vehicle stands in. `s`: its numbers. `turns`: it can be turned round. */
export function vehicle(holder, s, { turns = true, yaw = Math.PI - 0.5 } = {}) {
  const at = holder.getWorldPosition(new THREE.Vector3()),
    was = holder.rotation.y;
  let idle = 0;
  return {
    x: at.x,
    y: at.y + (s.two ? 0.55 : 0.75),
    z: at.z,
    yaw,
    pitch: 0.12,
    fov: 42,
    tall: s.two ? 1.6 : 2.2,
    wide: s.L * 1.06,
    free: true,
    step(dt, turn) {
      if (!turns) return;
      idle += dt * 0.22;
      holder.rotation.y = was + idle + turn;
    },
    end() {
      if (turns) holder.rotation.y = was;
    },
  };
}

// ---------- the start screen ----------
export const RIVER = { x: -358, z: -1294, yaw: 1.32 }; // the promenade: behind you the river, the bridge and the evening sun

/** Saurav, Richa and a motorbike by the river. `choose(who)` moves the camera to one of them. */
export function atTheRiver(g) {
  const { w, scene } = g,
    group = new THREE.Group(),
    sy = Math.sin(RIVER.yaw),
    cy = Math.cos(RIVER.yaw),
    // right: to the right in the picture. front: towards the camera
    put = (o, right, front, turn) => {
      const x = RIVER.x + cy * right + sy * front,
        z = RIVER.z - sy * right + cy * front;
      o.position.set(x, w.height(x, z), z);
      o.rotation.y = RIVER.yaw + turn;
      group.add(o);
      return o;
    },
    cast = {};
  let now = g.p.who;
  put(makeVehicle("bike", 1000), 0.05, -0.95, 1.15);
  for (const [who, right, turn] of [
    ["richa", -0.76, 0.22],
    ["saurav", 0.76, -0.22],
  ]) {
    const fits = outfits(who),
      wear = who === now && fits.find((o) => o.id === g.places.wear);
    const m = put(makeFolk((wear || fits[0]).f), right, 0, turn);
    m.userData.idle = "none";
    cast[who] = { m, x: m.position.x, y: m.position.y, z: m.position.z, right, turn, go: who === now ? 1 : 0, t: 9 };
  }
  scene.add(group);
  const shot = {
    x: 0,
    y: 0,
    z: 0,
    yaw: RIVER.yaw,
    pitch: 0.035,
    tall: 2.1,
    wide: 1.9,
    left: true,
    choose(who) {
      if (who !== now) cast[who].t = 0;
      now = who;
      const c = cast[who];
      shot.x = c.x - cy * c.right * 0.6; // a little to the middle: the other one stays in the picture
      shot.y = c.y + 0.98;
      shot.z = c.z + sy * c.right * 0.6;
      shot.yaw = RIVER.yaw + c.turn * 0.5;
    },
    /** Who stands under this place of the screen? */
    nearest(x, cam) {
      const at = (who) => ((cast[who].m.position.clone().project(cam).x + 1) / 2) * innerWidth;
      return Object.keys(cast).sort((a, b) => Math.abs(at(a) - x) - Math.abs(at(b) - x))[0];
    },
    step(dt, turn) {
      g.t += dt;
      for (const who in cast) {
        const c = cast[who],
          on = who === now;
        c.t += dt;
        c.go = lerp(c.go, on ? 1 : 0, 1 - Math.exp(-dt * 5));
        c.m.position.x = c.x + sy * c.go * 0.45; // the chosen one comes a step forward
        c.m.position.z = c.z + cy * c.go * 0.45;
        c.m.rotation.y = RIVER.yaw + c.turn + (on ? turn : 0);
        const waves = on && c.t < clipLen("wave");
        posePerson(
          c.m,
          "idle",
          g.t + c.right,
          0,
          waves ? { clip: "wave", ct: c.t } : on ? {} : { clip: "fold", ct: g.t },
        );
      }
      const { head } = g; // the torch of the game is the lamp of the photographer
      head.position.set(shot.x + sy * 4 - cy * 3, shot.y + 2.2, shot.z + cy * 4 + sy * 3);
      head.target.position.set(shot.x, shot.y + 0.2, shot.z);
      head.intensity = 26;
    },
    end() {
      group.removeFromParent();
      for (const who in cast) retire(cast[who].m);
    },
  };
  shot.choose(now);
  return shot;
}
