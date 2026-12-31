// The finished game, really drawn, in every browser we test: the road is under your feet and in the picture, also after
// another graphics setting is chosen in the menu.
import { expect, test } from "@playwright/test";
import { sceneryHelpers } from "../support/scenery.js";
import { serveDist } from "./support/server.js";

test("the whole street, before and after another graphics setting", async ({ page, browserName }) => {
  const server = await serveDist();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text().slice(0, 500)));
  await page.addInitScript(() => {
    localStorage.setItem("narayanghat-save-v1-gfx", "low");
    localStorage.setItem("narayanghat-save-v1-v", "11");
  });
  await page.goto(server.url);
  await page.waitForFunction("window.G", null, { timeout: 150_000 });
  await page.evaluate(sceneryHelpers);
  await page.evaluate(async () => {
    document.getElementById("play").click();
    // without a graphics card a picture takes seconds: only those that are looked at are drawn
    const { render } = VIEW;
    VIEW.render = () => {};
    window.LOOK = () => {
      VIEW.render = render;
      const share = ROADSHARE();
      VIEW.render = () => {};
      return share;
    };
    await G.w.ensure(-300, -745);
    Object.assign(G.p, { x: -300, z: -745 });
    G.time = 10;
  });
  // Chromium has no graphics chip here, and tests/e2e/scenery.spec.js looks at all five settings in it
  const levels = browserName === "chromium" ? ["low", "eco", "low"] : ["low", "eco", "medium", "low"];
  for (const level of levels) {
    await page.evaluate((level) => {
      const choice = document.getElementById("gfx");
      choice.value = level;
      choice.dispatchEvent(new Event("change"));
    }, level);
    const missing = () =>
      page.evaluate((level) => {
        if (VIEW.gfx?.level !== level || document.getElementById("fade").classList.contains("on"))
          return ["everything"];
        return MISSING(100);
      }, level);
    await expect.poll(missing, { message: `${level}: nothing is missing`, timeout: 120_000 }).toEqual([]);
    const share = await page.evaluate(() => LOOK());
    expect(share, `${level}: the road is in the picture`).toBeGreaterThan(0.05);
  }
  expect(errors).toEqual([]);
  await server.close();
});
