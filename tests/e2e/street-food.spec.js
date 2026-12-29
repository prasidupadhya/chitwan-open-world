// Helpers that this test puts into the page:
/* global say */
import { test } from "./support/game.js";

test.use({ graphics: "medium" });

test("Carts and tea stalls beside the road", async ({ game: { page: p, ok } }) => {
  await p.evaluate(async () => {
    for (const s of [...G.stalls.list])
      if (s.wait) {
        await G.w.ensure(s.x, s.z);
        G.stalls.pitch(s);
      }
    await G.w.ensure(G.stalls.list[0].x, G.stalls.list[0].z);
  });
  const T = (n, f, c) => p.evaluate(f).then((x) => ok(n, c(x), x));
  await p.evaluate(async () => {
    UIX.instant = 1;
  });
  await T(
    "stalls stand clear of roads, walls and water",
    async () => {
      const c = {};
      let bad = 0;
      for (const s of G.stalls.list) {
        c[s.k] = (c[s.k] || 0) + 1;
        const r = G.w.nearestRoad(s.x, s.z, 5);
        if (G.w.buildingAt(s.x, s.z) || (r && r.d < r.r.w / 2 + 0.5)) bad++;
      }
      return { ...c, bad };
    },
    (x) => x.momo >= 7 && x.chiya >= 4 && x.bad === 0,
  );
  await T(
    "walk up to a momo cart, order, eat, pay 25% less than a restaurant",
    async () => {
      window.say = async (...W) => {
        const q = G.talk;
        for (const w of W) {
          for (let i = 0; i < 400 && !q.L && q.o; i++) STEP(0.05);
          if (!q.o) return "closed";
          const i = typeof w === "number" ? w : q.L.findIndex((l) => l[0].startsWith(w));
          if (i < 0) return "no " + w;
          q.choose(i);
        }
        for (let i = 0; i < 400 && q.o; i++) STEP(0.05);
        return "ok";
      };
      const s = G.stalls.list.find((s) => s.k === "momo");
      await tp(s.x + s.dx * 1.4, s.z + s.dz * 1.4);
      sim(0.3);
      G.p.hp = 40;
      const m = G.p.money,
        pr = G.prompt();
      G.use();
      for (let i = 0; i < 400 && !G.talk.L; i++) STEP(0.05);
      const L = G.talk.L.filter((l) => l[2]).map((l) => l[0]);
      await say(0, "Make it", "That's");
      sim(1);
      const pose = G.p.pose;
      sim(16);
      return [pr, L, pose, Math.round(G.p.hp), m - G.p.money, G.p.pose];
    },
    (x) => /momo cart/.test(x[0]) && x[1].length === 3 && x[2] === "stand" && x[3] >= 75 && x[4] === 120 && !x[5],
  );
  await p.setViewportSize({ width: 800, height: 500 });
  await p.addStyleTag({ content: "#hud{display:none}" });
  await p.evaluate(async () => dispatchEvent(new Event("resize")));
  for (const [i, [k, h]] of [
    ["momo", 9.5],
    ["chat", 9.5],
    ["sekuwa", 18.6],
    ["chiya", 7.5],
  ].entries()) {
    const pose = `(async () => { const s = G.stalls.list.filter(s => s.k === "${k}")[${i ? 0 : 1}], c = VIEW.cam; G.time = ${h}; VIEW.rush = 1; if (G.dist(s) > 5) await tp(s.x + s.dx * 3.4, s.z + s.dz * 3.4); for (let i = 0; i < 12; i++) STEP(.03); G.p.mesh.visible = false; c.fov = 55; c.updateProjectionMatrix(); const a = s.ry + .55; c.position.set(s.x + Math.sin(a) * 4.1, s.y + 1.75, s.z + Math.cos(a) * 4.1); c.lookAt(s.x, s.y + 1.15, s.z); VIEW.render(.016); })()`;
    await p.evaluate(pose);
    await p.waitForTimeout(500);
    await p.evaluate(pose);
  }
});
