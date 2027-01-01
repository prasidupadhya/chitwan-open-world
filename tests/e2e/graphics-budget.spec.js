// The graphics settings change what is really kept and drawn, in the running game, and give it back. Phones, hidden pages and a
// graphics chip that stops are part of it.
import { expect } from "@playwright/test";
import { test } from "./support/game.js";

test.describe.configure({ mode: "parallel" });

test("Low, High and Low again: other targets, other passes, and the memory comes back", async ({
  game: { page, ok },
}) => {
  test.setTimeout(600_000); // without a graphics card every shader of High takes long to build, twice
  const rows = await page.evaluate(async () => {
    await tp(-300, -745);
    const rows = [];
    for (const level of ["low", "high", "low", "high", "low"]) {
      const start = { x: G.p.x, money: G.p.money, player: G.p.mesh };
      await GRAPHICS(level);
      VIEW.rush = 1;
      // a slow computer builds fewer houses in a frame: counted is when all of them stand
      for (let i = 0; i < 60 || (i < 900 && !(VIEW.settled(G.p.x, G.p.z, 400) && !VIEW.jobs.length)); i++) {
        FRAME();
        if (i % 20 === 0) await new Promise((resolve) => setTimeout(resolve));
      }
      VIEW.rush = 0;
      // the same people each time: what they wear is not part of the setting
      G.peds.length && G.peds.splice(0).forEach((o) => o.m.removeFromParent());
      G.vehicles.splice(0).forEach((v) => v.m.removeFromParent());
      VIEW.renderer.shadowMap.needsUpdate = true;
      VIEW.render(0.03);
      const { memory, programs } = VIEW.renderer.info;
      const metals = [];
      VIEW.scene.traverse((o) => {
        for (const m of [o.material].flat())
          if (m?.metalness > 0 && m.metalness < 0.9 && !m.metalnessMap && m.name !== "gold paint")
            metals.push(m.metalness);
      });
      rows.push({
        preset: VIEW.gfx.preset,
        geometries: memory.geometries,
        textures: memory.textures,
        programs: programs.length,
        shadow: VIEW.sun.shadow.map.width,
        post: VIEW.post?.constructor.name.replace("_", "") || "",
        passes: VIEW.post?.c?.passes?.length || 0,
        planar: !!VIEW.gfx.fx.planar,
        ratio: VIEW.renderer.getPixelRatio(),
        env: !!VIEW.scene.environment,
        metals: metals.length,
        same: G.p.x === start.x && G.p.money === start.money && G.p.mesh === start.player,
      });
    }
    return rows;
  });
  const [, high, low, high2, low2] = rows;
  ok(
    "the game went on",
    rows.every((r) => r.same),
    rows,
  );
  ok("presets", rows.map((r) => r.preset).join() === "Low,High,Low,High,Low", rows);
  ok("Low has a small shadow map, High a larger one", low.shadow === 1024 && high.shadow === 2048, rows);
  ok("Low has no passes after the scene, High the full stack", low.passes === 0 && high.passes >= 6, rows);
  ok("no mirror on Low", !low.planar && high.planar, rows);
  ok("High keeps more", high.textures > low.textures && high.programs > 0, rows);
  ok(
    "every surface is metal or not",
    rows.every((r) => !r.metals),
    rows,
  );
  ok("light from the sky picture on High", high.env, rows);
  // the second round trip must cost nothing
  ok("geometries come back", low2.geometries <= low.geometries * 1.05 + 5, rows);
  ok("textures come back", low2.textures <= low.textures + 4, rows);
  ok("and those of High", high2.textures <= high.textures + 4 && high2.geometries <= high.geometries * 1.05 + 5, rows);
  ok("programs come back", low2.programs <= low.programs + 4, rows);
});

test("A hidden page asks for no pictures", async ({ game: { page, ok } }) => {
  const asked = await page.evaluate(() => {
    let n = 0;
    const real = window.requestAnimationFrame;
    window.requestAnimationFrame = (callback) => {
      n++;
      return real(callback);
    };
    const hide = (hidden) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    const count = () => {
      n = 0;
      for (let i = 0; i < 5; i++) FRAME();
      return n;
    };
    const before = count();
    hide(true);
    const during = count();
    hide(false);
    return { before, during, after: count() };
  });
  ok("it stops and goes on", asked.before === 5 && asked.during === 0 && asked.after === 5, asked);
});

test("The numbers of the debug display", async ({ game: { page, ok } }) => {
  const text = await page.evaluate(() => {
    document.getElementById("debugc").click();
    for (let i = 0; i < 40; i++) FRAME();
    const shown = document.getElementById("debug").textContent;
    document.getElementById("debugc").click();
    return { shown, gone: !document.getElementById("debug") };
  });
  for (const part of [/\d+ fps {2}[\d.]+ ms/, /Low \(low\)/, /DPR [\d.]+/, /draw calls/, /geometries.*textures/])
    ok(`it shows ${part}`, part.test(text.shown), text.shown);
  ok("and goes away", text.gone);
});

for (const comesBack of [true, false])
  test(`The graphics chip stops${comesBack ? "" : " for good"}: the game comes back where it was`, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("narayanghat-save-v1-gfx", "eco");
      localStorage.setItem("narayanghat-save-v1-v", "11");
    });
    await page.goto("/");
    const started = () => page.waitForFunction("window.G", null, { timeout: 150_000, polling: 200 });
    await started();
    const loaded = page.waitForEvent("load", { timeout: 150_000 });
    const place = await page.evaluate((comesBack) => {
      VIEW.renderer.render = () => {};
      document.getElementById("play").click();
      G.p.money = 4321;
      window.old = true;
      const chip = VIEW.renderer.getContext().getExtension("WEBGL_lose_context");
      chip.loseContext();
      if (comesBack) setTimeout(() => chip.restoreContext(), 500);
      return [G.p.x, G.p.z];
    }, comesBack);
    await loaded;
    await started();
    const back = await page.evaluate(() => ({
      old: window.old,
      money: G.p.money,
      off: document.getElementById("title").classList.contains("off"),
      far: Math.hypot(G.p.x, G.p.z),
    }));
    expect(back.old).toBeUndefined();
    expect(back.money).toBe(4321);
    expect(back.off, "in the middle of the game, not on the start screen").toBe(true);
    expect(Math.abs(back.far - Math.hypot(...place))).toBeLessThan(5);
  });

test.describe("on a phone", () => {
  test.use({
    graphics: "",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 3,
  });

  test("Low, sharp enough but not more, 30 pictures a second, pedals under the thumb", async ({
    game: { page, ok },
  }) => {
    const phone = await page.evaluate(async () => {
      const box = (id) => {
        const { width, height, right, bottom } = document.getElementById(id).getBoundingClientRect();
        return { width, height, right, bottom };
      };
      let steps = 0;
      const step = G.step;
      G.step = function (dt) {
        steps += dt;
        return step.call(this, dt);
      };
      let drawn = 0;
      const cam = VIEW.between;
      VIEW.between = function (k) {
        drawn++;
        return cam.call(this, k);
      };
      for (let i = 0; i < 120; i++) FRAME(1000 / 120);
      VIEW.between = cam;
      G.step = step;
      const car = G.addVehicle("suv", G.p.x + 2, G.p.z, 0);
      G.enter(car);
      for (let i = 0; i < 90; i++) FRAME();
      const press = (id, type) =>
        document.getElementById(id).dispatchEvent(new PointerEvent(type, { pointerId: 7, bubbles: true }));
      document.getElementById("bA").setPointerCapture = document.getElementById("bJ").setPointerCapture = () => {};
      press("bA", "pointerdown");
      FRAME();
      const gas = G.input.y;
      press("bJ", "pointerdown");
      FRAME();
      const both = G.input.y;
      press("bA", "pointerup");
      press("bJ", "pointerup");
      FRAME();
      return {
        preset: VIEW.gfx.preset,
        ratio: VIEW.renderer.getPixelRatio(),
        tex: VIEW.gfx.texture,
        drawn,
        steps,
        gas,
        both,
        free: G.input.y,
        pedals: [box("bA"), box("bJ")],
        stick: box("stick"),
        canvas: getComputedStyle(document.getElementById("c")).touchAction,
        scroll: getComputedStyle(document.body).overscrollBehaviorY,
      };
    });
    ok("the preset is Low", phone.preset === "Low", phone);
    ok("one pixel for each CSS pixel", phone.ratio <= 1 && phone.tex <= 1024, phone);
    ok("30 of 120 pictures in a second", phone.drawn >= 28 && phone.drawn <= 32, phone);
    ok("but the game keeps its speed", Math.abs(phone.steps - 1) < 0.1, phone);
    ok("gas, the brake wins, and both let go", phone.gas === 1 && phone.both === -1 && phone.free === 0, phone);
    ok(
      "pedals for a thumb",
      phone.pedals.every((b) => b.width >= 60 && b.height >= 60),
      phone,
    );
    ok(
      "inside the screen",
      phone.pedals.every((b) => b.right <= 390 && b.bottom <= 844),
      phone,
    );
    ok("a stick for the other thumb", phone.stick.width >= 100, phone);
    ok("no scrolling or zooming by accident", phone.canvas === "none" && phone.scroll === "none", phone);
  });
});
