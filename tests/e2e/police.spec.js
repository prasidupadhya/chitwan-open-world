import { test } from "./support/game.js";

test("Police find you, chase you and give up", async ({ game: { page: p, ok } }) => {
  for (const [name, x, z] of [
    ["barracks yard", 300, 440],
    ["Lions Chowk", -60, -400],
    ["Hakim Chowk", 847, 1950],
    ["Pulchowk", -455, -921],
  ]) {
    const c = await p.evaluate(
      async ([x, z]) => {
        for (const c of G.cops) G.scene.remove(c.m);
        G.cops = [];
        for (const v of [...G.vehicles]) if (v.drv === "police" || v.empty) G.removeVehicle(v);
        G.p.god = 0;
        G.p.hp = 100;
        G.p.heat = 0;
        await tp(x, z);
        G.crime(2);
        let m = 0,
          md = 999;
        const t = sim(75, () => {
          m = Math.max(m, G.vehicles.filter((v) => v.drv === "police").length);
          for (const o of [...G.cops, ...G.vehicles.filter((v) => v.drv === "police")]) md = Math.min(md, G.dist(o));
          return G.p.mode === "dead";
        });
        return { end: document.getElementById("bigt").textContent, t, vans: m, closest: +md.toFixed(1) };
      },
      [x, z],
    );
    ok("police reach a standing player: " + name, c.t > 0 && c.vans > 0, c);
    await p.waitForTimeout(3800);
  }
});
