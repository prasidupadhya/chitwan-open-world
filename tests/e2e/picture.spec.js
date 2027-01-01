// The street by day, in the rain and at night is really drawn, and no material breaks (a broken one is an error in the
// console, which fails every test).
import { test } from "./support/game.js";

for (const graphics of ["low", "medium"])
  test.describe(graphics, () => {
    test.use({ graphics });

    test(`The street is drawn on ${graphics}`, async ({ game: { page, ok } }) => {
      const colours = await page.evaluate(async () => {
        await tp(-300, -745);
        VIEW.rush = 1;
        for (let i = 0; i < 60; i++) FRAME();
        const canvas = document.getElementById("c");
        const small = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        const result = {};
        for (const [name, hour, wet] of [
          ["day", 10, 0],
          ["rain", 16, 0.8],
          ["night", 21, 0],
        ]) {
          G.time = hour;
          G.weather.wet = wet;
          FRAME(100); // untouched for 45 seconds the game rests at 15 pictures a second, and would skip a short frame
          VIEW.renderer.shadowMap.needsUpdate = true;
          for (let i = 0; i < 2; i++) VIEW.render(0.03);
          small.drawImage(canvas, 0, 0, 32, 18);
          const { data } = small.getImageData(0, 0, 32, 18);
          const light = Array.from({ length: 32 * 18 }, (_, i) => data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]);
          result[name] = {
            mean: Math.round(light.reduce((sum, value) => sum + value) / light.length / 3),
            kinds: new Set(light).size,
          };
        }
        return result;
      });
      ok(
        "every picture shows something",
        Object.values(colours).every((c) => c.kinds > 60),
        colours,
      );
      // Medium builds a picture up over many frames: here the old light is still in it
      if (graphics === "low") ok("night is darker than day", colours.night.mean < colours.day.mean * 0.7, colours);
    });
  });

test.describe("high", () => {
  test.use({ graphics: "high" });

  test("On High the lamps glow at night, not the sand under them", async ({ game: { page, ok } }) => {
    const light = await page.evaluate(async () => {
      const [, x, z] = UIX.spots().find(([name]) => name === "Narayani River Park");
      await tp(x, z);
      G.time = 21;
      VIEW.rush = 1;
      for (let i = 0; i < 60; i++) FRAME();
      const canvas = document.getElementById("c");
      const small = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      const { post } = VIEW;
      // as in a browser that lets nobody read the picture: the eye does not get used to the dark, and both pictures are alike
      Object.assign(post.eye, { look() {}, met: null, gain: 1 });
      const mean = (glow) => {
        post.bloom.enabled = glow;
        post.cut = 1;
        for (let i = 0; i < 2; i++) VIEW.render(0.03);
        small.drawImage(canvas, 0, 0, 32, 18);
        return small.getImageData(0, 0, 32, 18).data.reduce((sum, value, i) => sum + (i % 4 < 3 ? value : 0), 0) / 1728;
      };
      return [mean(true), mean(false)];
    });
    ok("the glow adds little to the picture", light[1] > 20 && light[0] < light[1] * 1.15, light);
  });
});
