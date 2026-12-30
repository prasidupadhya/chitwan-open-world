// A name board at every chowk, and the elephant of Hatti Chowk. They stand beside the junction, never in it.
import * as THREE from "three";
import { Build, box } from "./landmarkParts.js";
import { CHOWKS } from "./morePlaces.js";
import { TAU } from "./world.js";

/** The nearest place to a junction with `clear` metres of room round it: no road, house, water, pole or tree, and no house in the line of sight. */
export function freeSpot(w, x, z, clear) {
  const free = (a, b) => {
    for (let t = 0.1; t < 1; t += 0.1) if (w.buildingAt(x + (a - x) * t, z + (b - z) * t)) return false;
    for (let i = 0; i <= 8; i++) {
      const r = i && clear,
        p = a + Math.cos((i / 8) * TAU) * r,
        q = b + Math.sin((i / 8) * TAU) * r,
        road = w.nearestRoad(p, q);
      if ((road && road.d < road.r.w / 2 + 0.4) || w.buildingAt(p, q) || w.waterLevel(p, q) > w.height(p, q))
        return false;
    }
    const front = { x: a + Math.sign(x - a) * 2, z: b + Math.sign(z - b) * 2 };
    return !w.pushPosts({ x: a, z: b }, clear) && !w.pushPosts(front, 1.5);
  };
  for (let far = 4; far < 45; far++)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU,
        p = x + Math.cos(a) * far,
        q = z + Math.sin(a) * far;
      if (free(p, q)) return { x: p, z: q, yaw: Math.atan2(x - p, z - q) };
    }
  return null;
}

const post = (view, B, name) => {
  for (const k of [-1.6, 1.6]) B.add("metal", box(0.1, 2.9, 0.1), 0x8a9094, k, 1.15, 0);
  return view.board([name], 0, 2.15, 0.06, 0, 3.3, 0.8);
};

const spots = new Map(); // a board keeps its place when the scenery is built again
export const chowkSigns = (view) =>
  [...CHOWKS, ...view.w.places.filter((p) => p.kind === "chowk").map((p) => [p.name, p.x, p.z])].map(
    ([name, x, z]) => ({
      x,
      z,
      r: 260,
      build() {
        const { w } = view,
          elephant = name.startsWith("Hatti"),
          G = new THREE.Group();
        let spot = spots.get(name);
        if (!spot) {
          spot = freeSpot(w, x, z, elephant ? 2.6 : 1.4);
          if (!spot) return G;
          spots.set(name, spot);
          if (elephant) w.addPost(spot.x, spot.z, 1.7);
          else
            for (const k of [-1.6, 1.6])
              w.addPost(spot.x + Math.cos(spot.yaw) * k, spot.z - Math.sin(spot.yaw) * k, 0.08);
        }
        this.spot = spot;
        const B = new Build();
        G.position.set(spot.x, w.height(spot.x, spot.z), spot.z);
        G.rotation.y = spot.yaw;
        if (elephant) {
          B.add("matte", box(2.2, 1, 3.4), 0xb9b2a2, 0, 0.3, 0);
          const statue = view.statue?.("elephant")[0];
          if (statue) {
            statue.scale.multiplyScalar(0.7);
            statue.position.y = 0.8;
            G.add(statue);
          }
          G.add(view.board([name.split(",")[0]], 0, 0.42, 1.74, 0, 1.9, 0.46));
        } else G.add(post(view, B, name));
        B.done(G, true);
        return G;
      },
    }),
  );
