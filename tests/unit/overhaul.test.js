// Core overhaul invariants: no secrets/multiplayer, radio vehicle types, high-speed stability, 30/60/120 FPS vehicle determinism, mobile tags, and voice variety.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { joinParts } from "../../scripts/build/html-parts.js";
import { L } from "../../src/people/lines.js";
import { Bike, Car, SPEC } from "../../src/vehicles/physics.js";
import { VEH } from "../../src/vehicles/vehicleData.js";
import { inField } from "../../src/world/landmarkSites.js";

const ROOT = path.resolve(import.meta.dirname, "../..");
const page = joinParts(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"));

test("no multiplayer remnants or leaked secrets in source", () => {
  expect(fs.existsSync(path.join(ROOT, "src/net"))).toBe(false);
  expect(page).not.toContain('id="frb"');
  expect(page).not.toContain("Play with a friend");

  const walk = (dir) => {
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...walk(p));
      else if (/\.(js|html|css|json)$/.test(ent.name)) out.push(p);
    }
    return out;
  };
  for (const file of walk(path.join(ROOT, "src"))) {
    const text = fs.readFileSync(file, "utf8");
    expect(text, `no secret in ${file}`).not.toMatch(/sk_[a-f0-9]{20,}/);
    expect(text, `no STUN server in ${file}`).not.toContain("stun.l.google.com");
  }
});

test("mobile meta tags, touch buttons, quality presets, and accessibility toggles exist", () => {
  expect(page).toContain('name="apple-mobile-web-app-capable"');
  expect(page).toContain('name="mobile-web-app-capable"');
  expect(page).toContain("viewport-fit=cover");
  for (const id of ["stick", "bA", "bJ", "bE", "bW", "bAim", "bRadio", "bPause", "blood", "shake", "rmotion"]) {
    expect(page, `missing #${id}`).toContain(`id="${id}"`);
  }
  for (const preset of ["eco", "low", "medium", "high", "ultra"]) {
    expect(page, `missing preset ${preset}`).toContain(`value="${preset}"`);
  }
});

test("explicit vehicle radio classification: cars/jeeps only, never bikes or boats", () => {
  const expectedRadio = ["sedan", "ev", "hatch", "suv", "police", "gypsy", "micro", "bus", "truck"];
  const expectedSilent = ["bike", "bmx", "scooter", "duke", "safari", "tractor", "canoe", "jetski", "motorboat"];
  for (const k of expectedRadio) expect(Boolean(VEH[k].radio), `${k} should have radio`).toBe(true);
  for (const k of expectedSilent) expect(Boolean(VEH[k].radio), `${k} must not have radio`).toBe(false);
});

test("high-speed lane-change steering is responsive without flipping or spinning", () => {
  const flat = { h: () => 0, sport: 1.3 };
  for (const kind of ["hatch", "sedan", "suv", "duke"]) {
    const b = SPEC[kind].two ? new Bike(kind, 0, 0, 0, 0) : new Car(kind, 0, 0, 0, 0);
    for (let i = 0; i < 60 * 14 && b.vf < 28; i++) b.step(1 / 60, { thr: 1 }, flat);
    const y0 = b.yaw;
    for (let i = 0; i < 60 * 1.6; i++) b.step(1 / 60, { thr: 0.4, st: 1 }, flat);
    const turnedDeg = (Math.abs(b.yaw - y0) * 180) / Math.PI;
    expect(turnedDeg, `${kind} turns crisply at speed`).toBeGreaterThan(15);
    expect(turnedDeg, `${kind} does not spin out`).toBeLessThan(120);
    expect(b.up, `${kind} stays upright`).toBeGreaterThan(0.8);
  }
});

test("fixed-step vehicle physics stays consistent across 30, 60, and 120 FPS", () => {
  const flat = { h: () => 0, sport: 1.3 };
  const simAt = (fps) => {
    const b = new Car("sedan", 0, 0, 0, 0);
    const fixed = 1 / 60;
    const frameDt = 1 / fps;
    let acc = 0;
    for (let t = 0; t < 3; t += frameDt) {
      acc += frameDt;
      while (acc >= fixed - 1e-9) {
        b.step(fixed, { thr: 1, st: t > 1.5 ? 0.5 : 0 }, flat);
        acc -= fixed;
      }
    }
    return { z: b.p[2], x: b.p[0], v: b.vf, yaw: b.yaw };
  };
  const r30 = simAt(30);
  const r60 = simAt(60);
  const r120 = simAt(120);
  expect(Math.abs(r30.z - r60.z)).toBeLessThan(0.4);
  expect(Math.abs(r120.z - r60.z)).toBeLessThan(0.4);
  expect(Math.abs(r30.yaw - r60.yaw)).toBeLessThan(0.05);
  expect(Math.abs(r120.yaw - r60.yaw)).toBeLessThan(0.05);
});

test("varied non-namaste greetings and situational lines are defined and recorded", () => {
  const nonNamaste = ["hi8", "hi9", "hi10", "hi11", "hi12", "hi13", "hi14"];
  for (const k of [...nonNamaste, "hi2", "ab2", "cop5", "fear2", "drv1"]) {
    expect(L[k], `missing line ${k}`).toBeDefined();
  }
  for (const k of nonNamaste) {
    expect(L[k][0]).not.toContain("नमस्ते");
    expect(L[k][1].toLowerCase()).not.toContain("namaste");
  }
  const voices = JSON.parse(fs.readFileSync(path.join(ROOT, "public/audio/voices.json"), "utf8"));
  const spoken = new Set(Object.values(voices).flatMap((v) => Object.keys(v)));
  for (const k of [...nonNamaste, "hi2", "ab2", "cop5", "fear2", "drv1"]) {
    expect(spoken.has(k), `unrecorded line ${k}`).toBe(true);
  }
});

test("airport runway guard recognizes Bharatpur Airport field", () => {
  // Centre of Bharatpur Airport runway polygon ([-162..638, 633..1835])
  expect(inField(220, 1200)).toBe(true);
  // Chaubiskothi downtown road is outside airport
  expect(inField(-300, -745)).toBe(false);
});
