// Nobody appears, vanishes or falls down in front of your eyes.
import { test } from "./support/game.js";

// Moves the player along a road for a while and writes down who appeared or vanished in plain view.
async function watch([x, z], speed, seconds) {
  await tp(x, z);
  sim(1);
  const p = G.p,
    seen = [],
    crowd = [],
    { addPed, addVehicle, removeVehicle } = G,
    note = (o, what) => {
      if (G.inView(o, 80)) seen.push([what, Math.round(G.dist(o))]);
    };
  G.addPed = function (...a) {
    const o = addPed.apply(G, a);
    note(o, "person");
    return o;
  };
  G.addVehicle = function (...a) {
    const v = addVehicle.apply(G, a);
    note(v, "vehicle");
    return v;
  };
  G.removeVehicle = function (v) {
    note(v, "vehicle gone");
    removeVehicle.call(G, v);
  };
  const path = G.w.route(x, z, x + 900, z + 900);
  let i = G.w.ahead(path, p.x, p.z);
  p.god = 1;
  for (let t = 0; t < seconds; t += 0.25) {
    const people = new Set(G.peds);
    for (let left = speed / 4; left > 0 && i < path.length - 2;) {
      const dx = path[i] - p.x,
        dz = path[i + 1] - p.z,
        d = Math.hypot(dx, dz),
        k = d > left ? left / d : 1;
      p.x += dx * k;
      p.z += dz * k;
      if (d > 1) G.camYaw = Math.atan2(-dx, -dz);
      left -= d;
      if (k === 1) i += 2;
    }
    p.y = G.w.surface(p.x, p.z);
    VIEW.cam.position.set(p.x + Math.sin(G.camYaw) * 4, p.y + 2.4, p.z + Math.cos(G.camYaw) * 4);
    sim(0.25);
    for (const o of people) if (!G.peds.includes(o)) note(o, "person gone");
    crowd.push(G.peds.filter((o) => G.inView(o, 90)).length);
  }
  Object.assign(G, { addPed, addVehicle, removeVehicle });
  return { seen, crowd: crowd.reduce((a, b) => a + b) / crowd.length, vehicles: G.vehicles.length };
}

test("People and vehicles do not come out of nowhere", async ({ game: { page: p, ok } }) => {
  for (const [name, at, speed] of [
    ["walking at Bhat-Bhateni", [150, -115], 2],
    ["riding along the canal", [117, -191], 14],
    ["walking in Narayanghat", [-120, -424], 2],
  ]) {
    const r = await p.evaluate(`(${watch})(${JSON.stringify(at)}, ${speed}, 60)`);
    ok(`${name}: nobody appears or vanishes in view`, !r.seen.length, r);
    ok(`${name}: the street is not empty`, r.crowd > 0.5 && r.vehicles > 5, r); // the lane at the canal has about one person in view
  }
});

test("Vehicles cross the canals without falling in", async ({ game: { page: p, ok } }) => {
  const falls = await p.evaluate(async () => {
    const out = [];
    for (const [x, z] of [
      [117, -191],
      [85, -172],
    ]) {
      await tp(x + 25, z + 25);
      G.populate = () => {};
      for (const v of [...G.vehicles]) G.removeVehicle(v);
      for (let i = 0; i < 6; i++) {
        const { r } = G.w.nearestRoad(x, z, 4),
          fw = i % 2,
          a = G.w.along(r, 0, fw),
          v = G.addVehicle(["bike", "hatch", "suv"][i >> 1], a.x, a.z, Math.atan2(a.dx, a.dz), "npc");
        Object.assign(v, { ri: r.i, fw, d: 0, v: 4 });
        let low = 0;
        sim(14, () => {
          low = Math.min(low, v.y - G.w.ground(v.x, v.z));
          return v.ri !== r.i;
        });
        out.push(+low.toFixed(2));
        G.removeVehicle(v);
      }
      delete G.populate;
    }
    return out;
  });
  ok("no vehicle is lower than the ground beside the canal", Math.min(...falls) > -0.3, falls);
});
