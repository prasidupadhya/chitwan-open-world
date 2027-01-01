// The finished game, really drawn, in every browser we test: the road is under your feet and in the picture, also after
// another graphics setting is chosen in the menu.
import { expect, test } from "@playwright/test";
import { BUSY, lost } from "../support/lost.js";
import { sceneryHelpers } from "../support/scenery.js";
import { serveDist } from "./support/server.js";

test("the whole street, before and after another graphics setting", async ({ page, browserName }, { project }) => {
  const server = await serveDist();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !BUSY.test(message.text())) errors.push(message.text().slice(0, 500));
  });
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
  // Bharatpur lies on a plain. Some browsers change the colours that a page reads from a picture: heights must not come from there
  const steepest = await page.evaluate(() => {
    let most = 0;
    for (let x = -700; x < 100; x += 16)
      for (let z = -1100; z < -300; z += 16) most = Math.max(most, Math.abs(G.w.ground(x + 16, z) - G.w.ground(x, z)));
    return most;
  });
  expect(steepest, "metres up or down in 16 metres").toBeLessThan(4);
  // Chromium on Linux has no graphics chip here, and tests/e2e/scenery.spec.js looks at all five settings in it
  const windows = project.name.endsWith("windows");
  const levels = [
    "low",
    "eco",
    ...(windows || browserName !== "chromium" ? ["medium"] : []),
    ...(windows ? ["high"] : []),
    "low",
  ];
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
        if (VIEW.cam.position.distanceTo(G.p.mesh.position) > 9) return ["the camera"]; // it follows with the next frame
        return MISSING(100);
      }, level);
    await expect.poll(missing, { message: `${level}: nothing is missing`, timeout: 120_000 }).toEqual([]);
    const share = await page.evaluate(() => LOOK());
    expect(share, `${level}: the road is in the picture`).toBeGreaterThan(0.05);
  }
  expect(await page.evaluate(lost), "everything has a place").toEqual([]);
  expect(errors).toEqual([]);
  await server.close();
});
