// Starts the real game for a test. The clock of the page stands still: a test moves time itself, so results do not depend
// on how fast the computer is.
//
// In the page a test can use:
//   G, VIEW, MS     the game, the picture and the jobs
//   FRAME(ms)       one full frame, without drawing it
//   sim(s, until)   s seconds of play without drawing; stops when until() is true
//   tp(x, z)        go somewhere on foot, healthy and with empty hands
//   near(kind)      an animal of this kind
import { test as base, expect } from "@playwright/test";

const IGNORE = /GPU stall|ERR_|favicon|\[vite\]/;

export const test = base.extend({
  graphics: ["low", { option: true }],
  draws: [false, { option: true }], // true: the start draws for real, which takes half a minute without a graphics card

  game: async ({ page, graphics, draws }, use) => {
    const errors = [];
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type()) && !IGNORE.test(message.text() + message.location().url))
        errors.push(message.text().slice(0, 500));
    });
    page.on("pageerror", (error) => errors.push(`${error.message} ${error.stack?.slice(0, 500)}`));

    if (!draws) await page.addInitScript(noDrawing);
    await page.addInitScript((quality) => {
      // Some browsers take hold of the mouse at the start and some do not. The click that takes it back is not a punch.
      HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(Error("The mouse stays free in tests"));
      localStorage.setItem("narayanghat-save-v1-gfx", quality);
      localStorage.setItem("narayanghat-save-v1-v", "11");
      let queue = [];
      let time = 1000;
      window.requestAnimationFrame = (callback) => queue.push(callback);
      window.FRAME = (ms = 33) => {
        time += ms;
        const now = queue;
        queue = [];
        for (const callback of now) callback(time);
      };
    }, graphics);

    await page.goto("/");
    await page.waitForFunction("window.G", null, { timeout: 150_000, polling: 200 });
    await page.evaluate(helpers);
    await page.evaluate(() => document.getElementById("play").click());

    /** One check. The test goes on after a failed one, so a run shows everything that is wrong. */
    const ok = (name, condition, details = "") =>
      expect
        .soft(Boolean(condition), `${name} ${typeof details === "string" ? details : JSON.stringify(details)}`)
        .toBe(true);

    await use({ page, ok });
    ok("no errors in the console", !errors.length, errors.slice(0, 4));
  },
});

// Runs in the page. The first pictures, which the game draws while it loads, are left out. Without a graphics card they keep
// the browser busy for a minute. `ever`: later ones too.
export function noDrawing(ever) {
  let view;
  Object.defineProperty(window, "VIEW", {
    get: () => view,
    set(scene) {
      view = scene;
      const { render } = Object.getPrototypeOf(scene);
      scene.render = function (...a) {
        if (window.G && !ever) render.apply(this, a);
      };
    },
  });
}

// Runs in the page.
function helpers() {
  // The tests check rules, and drawing without a graphics card takes seconds, so FRAME does everything but draw.
  // VIEW.render() in a test does draw: see picture.spec.js.
  const frame = FRAME;
  window.FRAME = (ms) => {
    const draw = VIEW.render;
    VIEW.render = () => {};
    frame(ms);
    VIEW.render = draw;
  };

  for (let i = 0; i < 40; i++) FRAME();

  window.sim = (seconds, until) => {
    for (let i = 0; i < seconds * 30; i++) {
      G.step(1 / 30);
      MS.update(1 / 30);
      if (until?.(i)) return i / 30;
    }
    return -1;
  };

  window.tp = async (x, z, y) => {
    const player = G.p;
    await G.w.ensure(x, z);
    if (player.veh) G.exit();
    if (player.mount) G.dismount();
    Object.assign(player, { x, z, mode: "foot", hp: 100, heat: 0, kx: 0, kz: 0, vy: 0, stam: 100, down: 0, up: 0 });
    player.mesh.userData.rag = null;
    G.w.push(player, 0.4, G.w.height(x, z));
    player.y = y ?? G.w.surface(player.x, player.z);
    for (const key in G.input.keys) G.input.keys[key] = 0;
    G.input.x = G.input.y = 0;
    G.nr = null;
    G.populate(true);
  };

  window.near = (kind) => {
    const found = G.animals.find((a) => a.k === kind && !a.dead && !a.calf && !a.quest);
    if (found) return found;
    const home = G.homes.find((h) => h[0] === kind);
    const animal = G.addAnimal(kind, home[1], home[2]);
    animal.quest = 0;
    return animal;
  };
}
