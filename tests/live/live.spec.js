// The game on the internet: both addresses serve exactly the game that was tested, and it plays.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { BUSY, lost } from "../support/lost.js";

const html = fs.readFileSync(path.resolve(import.meta.dirname, "../../dist/index.html"), "utf8");
const [built] = html.match(/assets\/index-[\w-]+\.js/);

for (const address of ["https://chitwan.app/", "https://chitwanopenworld.pu10.workers.dev/"])
  test(`${address} plays the new version`, async ({ page, request }) => {
    const served = async () => (await (await request.get(address)).text()).includes(built);
    await expect.poll(served, { message: `${built} is published`, timeout: 300_000, intervals: [5_000] }).toBe(true);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && !BUSY.test(message.text())) errors.push(message.text().slice(0, 500));
    });
    await page.goto(address);
    await page.waitForFunction("window.G", null, { timeout: 150_000 });
    await page.evaluate(() => {
      VIEW.render = () => {};
      document.getElementById("play").click();
      const { t, p } = G;
      const { x, z } = p;
      window.WALKED = () => G.t - t > 2 && Math.hypot(p.x - x, p.z - z) > 1;
    });
    await page.keyboard.down("w");
    await page.waitForFunction("WALKED()");
    await page.keyboard.up("w");
    expect(await page.evaluate(lost)).toEqual([]);
    expect(errors).toEqual([]);
  });
