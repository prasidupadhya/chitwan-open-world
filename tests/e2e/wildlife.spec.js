// Helpers that this test puts into the page:
/* global THREE_ */
import { test } from "./support/game.js";

test("Rhinos, tigers and the rest of the park", async ({ game: { page: p, ok } }) => {
  const g = await p.evaluate(async () => {
    await tp(330, 1060);
    const o = {},
      V = new THREE_.Vector3();
    G.stepAnimals = () => {};
    for (const [k, L] of [
      ["tiger", [1.3, 3.5, 11]],
      ["rhino", [1.05, 3, 10]],
      ["elephant", [1.5, 5]],
      ["deer", [0.9, 12]],
      ["cow", [0.8]],
    ]) {
      const a = G.addAnimal(k, 330, 1060, { fix: 1 });
      a.m.visible = true;
      const r = [];
      for (const v of L) {
        Object.assign(a, { x: 330, z: 1060, yaw: 0, pv: v, bank: 0 });
        const I = a.m.userData.info,
          S = a.m.scale.x,
          prev = {};
        let slip = 0,
          path = 0,
          st = 0,
          g = null;
        for (let i = 0; i < 160; i++) {
          a.on = 1;
          G.p.x = a.x + 6;
          G.p.z = a.z;
          a.m.still = false;
          a.z += v / 60;
          a.y = 100;
          const h = G.w.height;
          G.w.height = () => 100;
          G.poseBeast(a, v, 1 / 60);
          G.w.height = h;
          a.m.updateMatrixWorld(true);
          for (const n of ["FL", "FR", "BL", "BR"]) {
            V.set(0, -(n[0] === "F" ? I.kF : I.kB), 0);
            a.m.userData.B[n + "2"].localToWorld(V);
            const up = V.y - 100;
            if (
              prev[n] &&
              up < 0.02 * S * I.H + 0.012 &&
              prev[n][1] < 0.02 * S * I.H + 0.012 &&
              Math.abs(up - prev[n][1]) < 0.0012 * Math.max(1, v) &&
              i > 20
            ) {
              slip += Math.abs(V.z - prev[n][0]);
              st++;
            }
            prev[n] = [V.z, up];
          }
        }
        r.push(+(slip / Math.max(1, st) / (v / 60)).toFixed(3));
      }
      o[k] = r;
      G.dropAnimal(a);
    }
    return o;
  });
  ok(
    "planted feet stay planted (slip as a share of walking speed)",
    Object.values(g)
      .flat()
      .every((v) => v < 0.1),
    g,
  );
  await p.evaluate(() => {
    delete G.stepAnimals;
  });
  const t = await p.evaluate(async () => {
    const a = G.addAnimal("rhino", 330, 1060, { fix: 1 });
    a.v = 11;
    const y = a.yaw;
    for (let i = 0; i < 60; i++) G.steer(a, y + 3, 1 / 60, 11);
    const w = a.yaw - y;
    G.dropAnimal(a);
    return [+(11 / w).toFixed(1), +((11 * w) / 9.81).toFixed(2)];
  });
  ok("a charging rhino needs room to turn (radius m, sideways g)", t[0] > 12 && t[1] < 0.9, t);
  const h = await p.evaluate(async () => {
    G.p.god = 1;
    for (const [x, z] of [
      [6000, 14600],
      [4200, 14300],
      [7400, 15000],
      [2500, 14500],
    ]) {
      await tp(x, z);
      sim(3);
      const d = G.animals.find((a) => a.k === "deer" && a.herd && a.herd.n > 3);
      if (!d) continue;
      const L = G.animals.filter((a) => a.herd === d.herd);
      G.p.x = d.x + 7;
      G.p.z = d.z;
      G.p.sp = 6;
      for (const a of L) a.fear = 0;
      const s = L.map((a) => [a.x, a.z]);
      sim(3);
      return [L.length, L.filter((a, i) => Math.hypot(a.x - s[i][0], a.z - s[i][1]) > 8).length];
    }
    return null;
  });
  ok("a chital herd bolts together", h && h[1] >= h[0] * 0.7, h);
  const c = await p.evaluate(async () => {
    const n = {};
    for (const [k, x, z] of [
      ["rhino", 6000, 14600],
      ["Kasara", -9400, 15600],
      ["Bishazari", 1000, 7750],
    ]) {
      await tp(x, z);
      sim(4);
      n[k] = G.animals.filter((a) => a.on).length + " animals";
    }
    return n;
  });
  console.log("INFO", JSON.stringify(c));
});
