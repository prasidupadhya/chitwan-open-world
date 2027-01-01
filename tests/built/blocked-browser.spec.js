// The finished game where the browser refuses what it may refuse, and where the connection is weak.
import { expect, test } from "@playwright/test";
import { lost } from "../support/lost.js";
import { serveDist } from "./support/server.js";

/** Starts to play and walks. Without a graphics card a picture takes seconds, so nothing is drawn. */
async function play(page, url) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url);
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
  await expect(page.locator("#fade")).not.toHaveClass(/on/);
  expect(errors).toEqual([]);
}

test("storage, sound, workers, controllers, the mouse and deep pictures are refused: you can play", async ({
  page,
  browserName,
}) => {
  const server = await serveDist();
  await page.addInitScript(() => {
    const no = () => {
      throw new DOMException("denied", "SecurityError");
    };
    const refuse = (object, name) => Object.defineProperty(object, name, { configurable: true, get: no });
    for (const name of ["localStorage", "sessionStorage", "indexedDB", "caches"]) refuse(window, name);
    refuse(Navigator.prototype, "serviceWorker");
    Navigator.prototype.getGamepads = no;
    Element.prototype.requestPointerLock = no;
    for (const name of ["AudioContext", "webkitAudioContext", "Worker"])
      window[name] = class {
        constructor() {
          no();
        }
      };
    const { getExtension } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.getExtension = function (name) {
      return /color_buffer/.test(name) ? null : getExtension.call(this, name);
    };
  });
  await play(page, server.url);
  // Chromium has no graphics chip in this test
  if (browserName === "chromium") await expect(page.locator(".sub")).toContainText("Turn on graphics acceleration");
  const level = () => page.evaluate(() => VIEW.gfx.level);
  const simple = /low|eco/; // the game goes down to Eco by itself where Low is slow
  expect(await level(), "what the graphics chip can draw").toMatch(simple);
  await page.evaluate(() => {
    const choice = document.getElementById("gfx");
    choice.value = "high";
    choice.dispatchEvent(new Event("change"));
  });
  await expect(page.locator("#toasts")).toContainText("can only draw Low", { timeout: 60_000 });
  expect(await level()).toMatch(simple);
  const shown = await page.evaluate(() => {
    const { material } = G.p.mesh.userData.mesh;
    return material.visible && !!material.map.image;
  });
  expect(shown, "you are there, in plain clothes").toBe(true);
  await server.close();
});

test("the link is opened inside an app, which leaves much of a browser out: you can play", async ({ page }) => {
  const server = await serveDist();
  await page.addInitScript(() => {
    const none = (object, name) => Object.defineProperty(object, name, { configurable: true, value: null });
    none(window, "localStorage");
    for (const name of ["serviceWorker", "getGamepads", "getBattery", "vibrate", "wakeLock", "clipboard", "share"])
      none(Navigator.prototype, name);
    for (const name of ["requestPointerLock", "requestFullscreen", "webkitRequestFullscreen"])
      none(Element.prototype, name);
    for (const name of ["Notification", "speechSynthesis", "requestIdleCallback", "caches"]) none(window, name);
    none(Screen.prototype, "orientation");
    // and the graphics chip is busy at first
    const { getContext } = HTMLCanvasElement.prototype;
    let busy = 3;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      return kind === "webgl2" && busy-- > 0 ? null : getContext.call(this, kind, ...rest);
    };
  });
  await play(page, server.url);
  await server.close();
});

/** Runs in the page: the first `dead` connections to the graphics chip are lost, each after `wait` ms. Nothing brings them back. */
function losesChip({ dead, wait = 0, again = true }) {
  if (performance.navigation.type === 1 && !again) return;
  const { getContext } = HTMLCanvasElement.prototype;
  const seen = new WeakSet();
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const gl = getContext.call(this, kind, ...rest);
    if (kind === "webgl2" && gl && !seen.has(this) && (this.id || !wait)) {
      seen.add(this);
      const lose = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
      if (dead-- > 0) wait ? setTimeout(lose, wait) : lose();
    }
    return gl;
  };
}

test("the graphics chip stops before the start: the game asks again on a new canvas", async ({ page }) => {
  const server = await serveDist();
  await page.addInitScript(losesChip, { dead: 3 });
  await play(page, server.url);
  expect(await page.evaluate(() => VIEW.renderer.getContext().isContextLost())).toBe(false);
  await expect(page.locator("#toasts")).not.toContainText("can only draw Low");
  await server.close();
});

test("the graphics chip is gone for good: the start says what to do", async ({ page }) => {
  const server = await serveDist();
  await page.addInitScript(losesChip, { dead: 1000 });
  await page.goto(server.url);
  await expect(page.locator("#lt")).toContainText("Close it completely and open it again", { timeout: 60_000 });
  await server.close();
});

test("the graphics chip stops while the game loads: it starts over, but only once", async ({ page }) => {
  const server = await serveDist();
  await page.addInitScript(losesChip, { dead: 1, wait: 300, again: false });
  await play(page, server.url);
  expect(await page.evaluate(() => performance.navigation.type), "it was loaded again").toBe(1);
  await page.addInitScript(losesChip, { dead: 1, wait: 300 });
  await page.reload();
  await expect(page.locator("#lt")).toContainText("the graphics chip stopped. Load the page again", {
    timeout: 200_000,
  });
  await server.close();
});

test("the unpacker of the pictures breaks: another one goes on, and everybody is dressed", async ({ page }) => {
  const server = await serveDist();
  await page.addInitScript(() => {
    let made = 0;
    window.BROKEN = 0;
    window.Worker = class extends Worker {
      number = ++made;
      pictures = 0;
      postMessage(message, ...rest) {
        // the first two fail from the third picture on
        if (message.type !== "transcode" || this.number > 2 || ++this.pictures < 3)
          return super.postMessage(message, ...rest);
        window.BROKEN++;
        const data = { type: "error", id: message.id, error: "Out of bounds memory access" };
        setTimeout(() => this.dispatchEvent(new MessageEvent("message", { data })), 5);
      }
    };
  });
  await play(page, server.url);
  expect(await page.evaluate(() => window.BROKEN)).toBeGreaterThan(2);
  expect(await page.evaluate(lost)).toEqual([]);
  await server.close();
});

test("a weak connection loses every file once: the game starts", async ({ page }) => {
  const server = await serveDist({ lose: /\.(bin|png|jpg|json|webp|ktx2|hdr)$/ });
  await play(page, server.url);
  expect(server.lost.size).toBeGreaterThan(20);
  await server.close();
});
