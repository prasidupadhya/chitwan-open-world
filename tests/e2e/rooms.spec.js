import { test } from "./support/game.js";

test.use({ graphics: "medium" });

test("Every kind of room from the inside", async ({ game: { page: p, ok } }) => {
  await p.setViewportSize({ width: 800, height: 500 });
  await p.addStyleTag({ content: "#hud{display:none}" });
  await p.evaluate(async () => {
    dispatchEvent(new Event("resize"));
    UIX.instant = 1;
  });
  for (const [n, k, i, e, l, eat] of [
    ["eat", "eat", 2, [-3.2, 2.1, 0.7], [1, 0.9, 6]],
    ["meal", "eat", 5, [-1.7, 1.35, 2.7], [-3.1, 0.8, 1.7], 1],
    ["clothes", "clothes", 0, [2.6, 2, 0.8], [-1, 0.9, 5]],
    ["cars", "cars", 0, [-8.5, 2.6, 0.9], [1, 0.7, 8]],
    ["bikes", "bikes", 1, [-4.6, 2, 0.8], [0.6, 0.8, 5.4]],
    ["room", "room", 0, [2.6, 2.1, 0.6], [-1, 0.8, 5.4]],
    ["garage", "garage", 0, [-5.4, 2.7, 0.7], [1, 0.6, 8]],
  ]) {
    await p.evaluate(
      async ([k, i, eat]) => {
        if (G.places.room) G.places.leave();
        const h = G.w.home.at(5, 12);
        if (k === "garage") {
          while (G.home.cars.length < 5)
            G.home.cars.push({
              k: ["ev", "duke", "sedan", "scooter"][G.home.cars.length % 4],
              sd: 1000 + G.home.cars.length,
            });
        }
        G.places.enter(
          k,
          k === "room" || k === "garage"
            ? { n: k === "room" ? "Your room" : "Your garage", x: h[0], z: h[1], dx: 0, dz: 1 }
            : G.places.list.filter((q) => q.k === k)[i],
        );
        for (let j = 0; j < 20; j++) STEP(0.05);
        if (eat) {
          G.places.seat(G.places.room, [{ ...(await import("/src/gameplay/interiors.js")).TABLE[eat], c: 100 }]);
          for (let j = 0; j < 30; j++) STEP(0.05);
        }
      },
      [k, i, eat],
    );
    const pose = `(async () => { const R = G.places.room, c = VIEW.cam; c.fov = 66; c.near = .08; c.updateProjectionMatrix(); c.position.set(R.ox + ${e[0]}, 6000 + ${e[1]}, R.oz + ${e[2]}); c.lookAt(R.ox + ${l[0]}, 6000 + ${l[1]}, R.oz + ${l[2]}); G.p.mesh.visible = true; VIEW.render(.016); })()`;
    await p.evaluate(pose);
    await p.waitForTimeout(150);
    await p.evaluate(pose);
  }
});
