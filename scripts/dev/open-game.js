// Opens the game in a browser without a window, for the tools in this folder. The clock of the page stands still.
import path from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const ROOT = path.resolve(import.meta.dirname, "../..");

export async function openGame({ graphics = "medium", width = 640, height = 360, args = [] } = {}) {
  const server = await createServer({ root: ROOT, server: { port: 0, hmr: false }, logLevel: "error" });
  await server.listen();
  const realGpu = process.env.REAL_GPU === "1";
  const glArgs = realGpu
    ? ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist"]
    : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
  const browser = await chromium.launch({
    headless: true,
    args: [...glArgs, ...args],
  });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = new Set();
  page.on("pageerror", (error) => errors.add(`${error.message} ${error.stack?.slice(0, 500)}`));
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type()) && !/GPU stall|ERR_|favicon|\[vite\]/.test(message.text()))
      errors.add(message.text().slice(0, 1000));
  });
  await page.addInitScript((quality) => {
    localStorage.setItem("narayanghat-save-v1-gfx", quality);
    localStorage.setItem("narayanghat-save-v1-v", "11");
    window.requestAnimationFrame = () => 0;
  }, graphics);
  const started = Date.now();
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction("window.G", null, { timeout: 150_000, polling: 200 });
  const startSeconds = (Date.now() - started) / 1000;
  await page.evaluate(() => document.getElementById("play").click());
  return {
    page,
    errors,
    startSeconds,
    close: async () => {
      await browser.close();
      await server.close();
    },
  };
}
