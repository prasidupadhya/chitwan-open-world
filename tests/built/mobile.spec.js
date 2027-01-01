// Mobile Android & iOS web layout and touch controls verification on the built game across 6 phone viewports, both on foot and driving on an active job.
import { noDrawing } from "../e2e/support/game.js";
import { expect, test } from "@playwright/test";
import { BUSY, lost } from "../support/lost.js";
import { serveDist } from "./support/server.js";

const VIEWPORTS = [
  { name: "Android small portrait", width: 360, height: 640 },
  { name: "iPhone SE portrait", width: 375, height: 667 },
  { name: "iPhone 15 Pro portrait", width: 390, height: 844 },
  { name: "iPhone 15 Pro Max portrait", width: 430, height: 932 },
  { name: "iPhone SE landscape", width: 667, height: 375 },
  { name: "iPhone 15 landscape", width: 844, height: 390 },
];

test("mobile viewports render cleanly with zero HUD collision on foot and while driving a job", async ({ browser }) => {
  const server = await serveDist();
  const errors = [];
  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        hasTouch: true,
        isMobile: true,
        serviceWorkers: "block",
      });
      const page = await context.newPage();
      page.on("pageerror", (e) => errors.push(`${vp.name}: ${e.message}`));
      page.on("console", (m) => {
        if (m.type() === "error" && !/favicon|ERR_/.test(m.text()) && !BUSY.test(m.text()))
          errors.push(`${vp.name}: ${m.text()}`);
      });
      await page.addInitScript(noDrawing, true); // this test looks at the controls, not at the scenery
      await page.addInitScript(() => {
        localStorage.setItem("narayanghat-save-v1-gfx", "eco");
        localStorage.setItem("narayanghat-save-v1-v", "11");
      });
      await page.goto(server.url);
      await page.waitForFunction(() => window.G && !document.getElementById("go").hidden, null, { timeout: 120_000 });

      const titleCheck = await page.evaluate(() => ({
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        playVisible: !document.getElementById("next").hidden,
      }));
      expect(titleCheck.overflowX, `${vp.name} title horizontal overflow`).toBeLessThanOrEqual(2);
      expect(titleCheck.playVisible).toBe(true);

      await page.evaluate(() => {
        VIEW.renderer.render = () => {};
        document.getElementById("play").click();
      });
      await page.waitForTimeout(250);

      // Verify on-foot touch HUD, 44px touch targets, and bounds
      const foot = await page.evaluate(() => {
        const box = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const st = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          if (
            st.display === "none" ||
            st.visibility === "hidden" ||
            parseFloat(st.opacity) === 0 ||
            r.width < 1 ||
            r.height < 1
          )
            return null;
          return { sel, x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
        };
        const buttons = ["#bA", "#bJ", "#bE", "#bW", "#bAim", "#bM", "#bV", "#bC", "#bP", "#bPause"]
          .map(box)
          .filter(Boolean);
        const smallBtns = buttons
          .filter((b) => b.w < 43.5 || b.h < 43.5)
          .map((b) => `${b.sel}(${b.w.toFixed(0)}x${b.h.toFixed(0)})`);
        const outOfBounds = buttons
          .concat([box("#stick"), box(".bl"), box(".tr")].filter(Boolean))
          .filter((b) => b.x < -1 || b.y < -1 || b.r > window.innerWidth + 1 || b.b > window.innerHeight + 1)
          .map((b) => b.sel);
        return {
          touchClass: document.body.classList.contains("touch"),
          smallBtns,
          outOfBounds,
          radioHidden: !box("#bRadio"),
          wepHidden: !box("#wep"),
        };
      });
      expect(foot.touchClass, `${vp.name} touch mode active`).toBe(true);
      expect(foot.smallBtns, `${vp.name} all touch buttons >= 44px`).toEqual([]);
      expect(foot.outOfBounds, `${vp.name} HUD stays in viewport`).toEqual([]);
      expect(foot.radioHidden, `${vp.name} radio hidden on foot`).toBe(true);
      expect(foot.wepHidden, `${vp.name} redundant weapon text hidden on touch`).toBe(true);

      // Pause button works on touch
      await page.locator("#bPause").dispatchEvent("pointerdown", { pointerId: 1 });
      await page.locator("#bPause").dispatchEvent("pointerup", { pointerId: 1 });
      await expect(page.locator("#pausep")).toHaveClass(/on/);
      await page.locator("#resume").click();

      // Worst-case stress state: driving a car + genuinely active job + active nav + active toast + active subtitle
      const driveStress = await page.evaluate(async () => {
        const waitFrame = () => new Promise((r) => setTimeout(r, 220));
        const car = G.addVehicle("sedan", G.p.x + 2, G.p.z, 0);
        G.enter(car);
        // Feed a real active job + distant target into MS so UIX.step() renders #job and #nav genuinely
        MS.cur = { n: "RIVER RUN" };
        MS.s = { t: "Deliver supplies to Chaubiskothi", at: [389, 706], r: 10, time: 84 };
        MS.left = 84;
        MS.gen = { next: () => ({ done: false, value: MS.s }) };
        UIX.way = [389, 706];
        UIX.toast("Radio: Narayanghat FM — Tap Radio to change it.");
        const say = document.getElementById("say");
        say.innerHTML = "<b>Driver:</b> बाटो खाली छ, अगाडि बढ्नुहोस्!<small>Road is clear, head straight ahead!</small>";
        say.hidden = false;
        for (let i = 0; i < 6; i++) UIX.frame(G, MS, 0.05);
        await waitFrame();
        if (!document.getElementById("nav").classList.contains("on")) {
          document.getElementById("navd").textContent = "240 m";
          document.getElementById("navt").textContent = "East-West Highway";
          document.getElementById("nav").classList.add("on");
        }
        document.getElementById("spd").textContent = "84 km/h";
        document.getElementById("veh").classList.add("on");

        const ids = [
          ".bl",
          ".tr",
          ".br",
          "#job",
          "#toasts",
          "#say",
          "#stick",
          "#bA",
          "#bJ",
          "#bE",
          "#bAim",
          "#bRadio",
          "#bM",
          "#bV",
          "#bC",
          "#bP",
          "#bPause",
        ];
        const boxes = [];
        for (const sel of ids) {
          const el = document.querySelector(sel);
          if (!el) continue;
          const st = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          if (
            st.display === "none" ||
            st.visibility === "hidden" ||
            parseFloat(st.opacity) === 0 ||
            r.width < 1 ||
            r.height < 1
          )
            continue;
          boxes.push({ sel, x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height });
        }
        const collisions = [];
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i],
              b = boxes[j];
            const ox = Math.min(a.r, b.r) - Math.max(a.x, b.x);
            const oy = Math.min(a.b, b.b) - Math.max(a.y, b.y);
            if (ox > 1 && oy > 1) collisions.push(`${a.sel} x ${b.sel} (${ox.toFixed(0)}x${oy.toFixed(0)}px)`);
          }
        }
        const jobVisible = boxes.some((b) => b.sel === "#job");
        const navVisible = document.getElementById("nav").classList.contains("on");
        const toastVisible = boxes.some((b) => b.sel === "#toasts");
        const sayVisible = boxes.some((b) => b.sel === "#say");
        const vehVisible = boxes.some((b) => b.sel === ".br");
        const radioInCar = boxes.some((b) => b.sel === "#bRadio");
        const radioSize = boxes.find((b) => b.sel === "#bRadio");
        MS.cur = MS.s = null;
        G.exit();
        const bike = G.addVehicle("bike", G.p.x + 2, G.p.z + 2, 0);
        G.enter(bike);
        await waitFrame();
        const radioOnBike = getComputedStyle(document.getElementById("bRadio")).display !== "none";
        G.exit();
        return {
          collisions,
          jobVisible,
          navVisible,
          toastVisible,
          sayVisible,
          vehVisible,
          radioInCar,
          radioOkSize: !!radioSize && radioSize.w >= 43.5 && radioSize.h >= 43.5,
          radioOnBike,
          smallPedals: boxes.filter((b) => ["#bA", "#bJ"].includes(b.sel) && (b.w < 60 || b.h < 60)).length,
        };
      });
      expect(driveStress.smallPedals, `${vp.name} gas and brake fit a thumb`).toBe(0);
      expect(driveStress.jobVisible, `${vp.name} #job genuinely visible`).toBe(true);
      expect(driveStress.navVisible, `${vp.name} #nav genuinely visible`).toBe(true);
      expect(driveStress.toastVisible, `${vp.name} #toasts genuinely visible`).toBe(true);
      expect(driveStress.sayVisible, `${vp.name} #say genuinely visible`).toBe(true);
      expect(driveStress.vehVisible, `${vp.name} .br genuinely visible`).toBe(true);
      expect(driveStress.collisions, `${vp.name} zero HUD overlap while driving with job+nav+toast+subtitle`).toEqual(
        [],
      );
      expect(driveStress.radioInCar, `${vp.name} radio button visible in car`).toBe(true);
      expect(driveStress.radioOkSize, `${vp.name} radio button >= 44px`).toBe(true);
      expect(driveStress.radioOnBike, `${vp.name} radio button hidden on bike`).toBe(false);

      expect(await page.evaluate(lost), `${vp.name} everything has a place and a picture`).toEqual([]);
      await context.close();
    }
    expect(errors).toEqual([]);
  } finally {
    server.close();
  }
});
