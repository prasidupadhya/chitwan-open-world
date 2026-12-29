// The game as players get it: an old saved game, sound that is really heard, and a start without network.
import { expect, test } from "@playwright/test";
import { serveDist } from "./support/server.js";

const SAVED = {
  x: -470,
  z: -900,
  money: 123456,
  time: 11,
  eco: 2,
  done: ["momo"],
  found: [],
  garage: [
    { k: "suv", sd: 3, mine: 1 },
    { k: "sedan", sd: 1002 },
  ],
  wardrobe: { own: ["red", "white", "home"], wear: "white", who: "saurav" },
};
const ready = (page) => page.waitForFunction("window.G", null, { timeout: 60_000 });

test.use({ launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } });

test("old saves, sound and the offline start", async ({ context }) => {
  const server = await serveDist();
  const errors = [];
  const open = async () => {
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && !/ERR_CONNECTION|Failed to load/.test(message.text()))
        errors.push(message.text());
    });
    return page;
  };

  await test.step("a saved game goes on", async () => {
    const page = await open();
    await page.goto(server.url);
    await page.evaluate((save) => localStorage.setItem("narayanghat-save-v1", JSON.stringify(save)), SAVED);
    await page.goto(server.url);
    await ready(page);
    await page.evaluate(() => {
      VIEW.renderer.render = () => {}; // drawing without a graphics card would slow down everything else
      document.getElementById("again").click();
    });
    await page.waitForTimeout(4000);
    expect(
      await page.evaluate(() => ({
        who: G.p.who,
        wear: G.places.wear,
        money: G.p.money,
        garage: G.home
          .saved()
          .map((v) => v.k)
          .sort(),
      })),
    ).toEqual({ who: "saurav", wear: "white", money: 123456, garage: ["sedan", "suv"] });

    // the lips follow the measured loudness: silence would leave them shut
    const heard = await page.evaluate(async () => {
      let loudest = 0;
      for (const line of ["y_walk", "y_hi", "y_news", "y_nice"]) {
        G.talk.line(null, ["", ""], line);
        for (let i = 0; i < 25 && loudest < 0.06; i++) {
          await new Promise((resolve) => setTimeout(resolve, 40));
          loudest = Math.max(loudest, G.p.mesh.userData.say || 0);
        }
      }
      return loudest;
    });
    expect(heard, "the player's voice is heard").toBeGreaterThan(0.05);

    const kept = () =>
      page.evaluate(async () =>
        (await (await caches.open("chitwan-v1")).keys()).some((request) => request.url.includes("voices.bin")),
      );
    await expect.poll(kept, { message: "the voices are kept for offline", timeout: 40_000 }).toBe(true);
    await page.close();
  });

  await test.step("without network", async () => {
    const page = await open();
    await page.goto(server.url);
    await ready(page);
    await page.waitForTimeout(3000);
    server.online = false;
    await page.goto(server.url);
    await ready(page);
    await page.close();
  });

  expect(server.missing).toEqual([]);
  expect(errors).toEqual([]);
  server.close();
});

test("Play can be pressed before everything has arrived", async ({ page }) => {
  const server = await serveDist({ hold: /people-full|audio\/(sounds|voices)/ });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(server.url);
  await page.waitForFunction(() => window.G && !document.getElementById("go").hidden, null, { timeout: 60_000 });
  await page.evaluate(async () => {
    VIEW.renderer.render = () => {};
    document.getElementById("play").click();
    await G.w.ensure(-474, -905);
    Object.assign(G.p, { x: -474, z: -905, y: G.w.surface(-474, -905, 1e4) });
    for (let i = 0; i < 5; i++) G.addPed(G.p.x + 2 + i, G.p.z + 2);
  });
  await page.waitForTimeout(700);
  const most = () =>
    page.evaluate(() =>
      Math.max(...G.peds.filter((o) => G.dist(o) < 14).map((o) => o.m.userData.mesh.geometry.index.count / 3)),
    );
  expect(await most(), "light bodies at first").toBeLessThan(2000);
  server.release();
  await expect.poll(most, { message: "full bodies while you play", timeout: 20_000 }).toBeGreaterThan(3000);
  expect(errors).toEqual([]);
  server.close();
});
