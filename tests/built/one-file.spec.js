// The one-file game, opened from disk with the network off. Only runs after `npm run build:single`.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { BUSY } from "../support/lost.js";

const FILE = path.resolve(import.meta.dirname, "../../dist-single/chitwan.html");

test("the one-file game plays from disk without a network", async ({ browser, browserName }) => {
  test.skip(!fs.existsSync(FILE), "dist-single/chitwan.html is not built");
  const safari = browserName === "webkit"; // offline, it opens no files from disk, either: there every request to the network fails instead
  const context = await browser.newContext({ offline: !safari, viewport: { width: 960, height: 560 } });
  if (safari) await context.route(/^https?:/, (route) => route.abort());
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !BUSY.test(message.text())) problems.push(message.text().slice(0, 200));
  });
  page.on("request", (request) => {
    if (!/^(file|blob|data):/.test(request.url())) problems.push(`asks for ${request.url().slice(0, 90)}`);
  });
  await page.goto(pathToFileURL(FILE).href);
  await page.waitForFunction("window.G", null, { timeout: 240_000 }); // 97 MB in one file: slow computers need a while
  await page.evaluate(() => {
    VIEW.renderer.render = () => {}; // drawing without a graphics card would slow down everything else
  });
  await page.click('[data-who="richa"]');
  await page.click("#next");
  await page.click("#play");
  await page.waitForFunction("G.t > 1", null, { timeout: 60_000 });
  expect(await page.evaluate(() => G.p.who)).toBe("richa");
  expect(
    await page.evaluate(() => [...document.fonts].filter((font) => font.status === "loaded").length),
  ).toBeGreaterThan(0);
  await page.keyboard.press("p");
  await page.waitForFunction("G.phone.on");
  expect(await page.locator(".pgrid button").count()).toBeGreaterThan(5);
  expect(problems).toEqual([]);
  await context.close();
});
