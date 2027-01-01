// The game as players get it: an old saved game, sound that is really heard, and a start without network.
import { expect, test } from "@playwright/test";
import { BUSY } from "../support/lost.js";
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
const ready = (page) => page.waitForFunction("window.G", null, { timeout: 150_000 });

test("old saves, sound and the offline start", async ({ context }) => {
  test.setTimeout(600_000); // four starts, in CI without a graphics card
  const server = await serveDist();
  const errors = [];
  const open = async () => {
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.SOUND = [];
      window.AudioContext = class extends AudioContext {
        constructor(...how) {
          super(...how);
          window.SOUND.push(this);
        }
      };
    });
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        !/ERR_CONNECTION|Failed to load/.test(message.text()) &&
        !BUSY.test(message.text())
      )
        errors.push(message.text());
    });
    return page;
  };

  await test.step("a saved game goes on", async () => {
    const page = await open();
    await page.goto(server.url);
    await ready(page); // a whole first visit: from now on every file is kept
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
    await page.goto(server.url + "brand/icon-16.png"); // the game saves when you leave it: the old save comes after that
    await page.evaluate((save) => localStorage.setItem("narayanghat-save-v1", JSON.stringify(save)), SAVED);
    await page.goto(server.url);
    await ready(page);
    // drawing without a graphics card would slow down everything else
    await page.evaluate(() => void (VIEW.renderer.render = () => {}));
    await page.locator("#again").click(); // by a real click: after that a browser allows sound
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

    const sound = () => page.evaluate(() => window.SOUND.map((s) => s.state === "running" && s.currentTime > 0));
    await expect.poll(sound, { message: "the sound is on", timeout: 30_000 }).toContain(true);
    // the lips follow the measured loudness: silence would leave them shut (without sound they would move by themselves)
    let next = 0;
    const heard = () =>
      page.evaluate(
        async (line) => {
          let loudest = 0;
          G.talk.line(null, ["", ""], line);
          for (let i = 0; i < 25 && loudest < 0.06; i++) {
            await new Promise((resolve) => setTimeout(resolve, 40));
            loudest = Math.max(loudest, G.p.mesh.userData.say || 0);
          }
          return loudest;
        },
        ["y_walk", "y_hi", "y_news", "y_nice"][next++ % 4],
      );
    // the voices arrive after the street does, in CI a good while after
    await expect.poll(heard, { message: "the player's voice is heard", timeout: 60_000 }).toBeGreaterThan(0.05);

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

test("The loading bar tells the truth", async ({ page }) => {
  const server = await serveDist({ hold: /people-full|audio\/voices/ });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.shown = [];
    new MutationObserver(() => {
      const percent = parseInt(document.getElementById("lt")?.textContent.match(/(\d+)%/)?.[1]);
      if (percent >= 0 && percent !== window.shown.at(-1)) window.shown.push(percent);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  await page.goto(server.url);
  await page.waitForTimeout(8000);
  const now = () => page.evaluate(() => [window.shown.at(-1), document.getElementById("go").hidden]);
  const [percent, closed] = await now();
  expect(closed, "no menu while two files are missing").toBe(true);
  expect(percent).toBeLessThan(80);

  server.release();
  await page.waitForFunction(() => window.G && !document.getElementById("go").hidden, null, { timeout: 150_000 });
  const shown = await page.evaluate(() => window.shown);
  expect(shown.at(-1)).toBe(100);
  expect(shown).toEqual([...shown].sort((a, b) => a - b));

  // what the first minute needs is there: nothing is fetched any more, and the street stands
  const before = await page.evaluate(() => performance.getEntriesByType("resource").length);
  const first = await page.evaluate(async () => {
    document.getElementById("play").click();
    VIEW.want = null;
    VIEW.update(G.p.x, G.p.z, 0.016);
    const triangles = (mesh) => {
      mesh.onBeforeRender(VIEW.renderer, VIEW.scene, VIEW.cam); // as if the camera saw them
      return mesh.geometry.index.count / 3;
    };
    const near = G.peds.filter((o) => VIEW.cam.position.distanceTo(o.m.position) < 14);
    const lightest = Math.min(...near.map((o) => triangles(o.m.userData.mesh)));
    return {
      street: VIEW.settled(G.p.x, G.p.z, VIEW.q.near),
      lightest,
      naked: G.peds.some((o) => !o.m.userData.mesh.material.map),
    };
  });
  expect(first.street, "every house around the player stands").toBe(true);
  expect(first.lightest, "full bodies").toBeGreaterThan(2000);
  expect(first.naked, "everybody is dressed").toBe(false);
  await page.waitForTimeout(1500);
  const late = await page.evaluate(
    (from) =>
      performance
        .getEntriesByType("resource")
        .slice(from)
        .map((entry) => entry.name)
        .filter((name) => !/\/music\/|\/brand\/icon-/.test(name)), // the browser gets the icon of the tab when it likes
    before,
  );
  expect(late, "nothing is fetched after 100%").toEqual([]);
  expect(errors).toEqual([]);
  server.close();
});
