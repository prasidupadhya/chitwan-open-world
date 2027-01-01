// Nothing of the map may be missing from the scene: roads, poles, lamps, wires and houses. Not after another graphics
// setting, and not after a long way in a moment on a slow computer.
import { sceneryHelpers } from "../support/scenery.js";
import { test } from "./support/game.js";

test.describe.configure({ mode: "parallel" });
test.beforeEach(async ({ game: { page } }) => {
  await page.evaluate(sceneryHelpers);
  await page.evaluate(() => {
    // What is far away is hidden every few pictures. Long ones: untouched for 45 seconds the game rests, and skips short ones
    window.calm = () => {
      for (let i = 0; i < 20; i++) FRAME(100);
    };
  });
});

test("Every graphics setting has the whole street, however often it is changed", async ({ game: { page, ok } }) => {
  test.setTimeout(600_000);
  const rows = await page.evaluate(async () => {
    await tp(-300, -745); // beside a canal, too
    const rows = [];
    const look = (level) => {
      VIEW.rush = 1;
      for (let i = 0; i < 4000 && (i < 60 || VIEW.busy); i++) FRAME();
      VIEW.rush = 0;
      calm();
      rows.push({ level, missing: MISSING(160, 700), census: CENSUS() });
    };
    look("low");
    for (const level of ["medium", "eco", "high", "ultra", "low", "medium", "eco", "high", "ultra", "low"]) {
      await GRAPHICS(level);
      look(level);
    }
    return rows;
  });
  const first = {};
  for (const [i, { level, missing, census }] of rows.entries()) {
    ok(`${i}. ${level}: nothing is missing`, !missing.length, missing);
    const other = (first[level] ||= census);
    const changed = Object.keys({ ...census, ...other }).filter(
      (kind) => Math.abs((census[kind] || 0) - (other[kind] || 0)) > 100 + (other[kind] || 0) * 0.03,
    );
    ok(
      `${i}. ${level}: as much of everything as the first time`,
      !changed.length,
      changed.map((k) => [k, other[k], census[k]]),
    );
  }
  await page.evaluate(() => {
    G.time = 10;
    FRAME(100);
  });
  const share = await page.evaluate(() => ROADSHARE());
  ok("the road is really in the picture", share > 0.05, share);
});

/** A slow computer that is the same everywhere: every look at the clock costs `cost` milliseconds. */
const slow = (cost) => {
  const real = performance.now.bind(performance);
  let extra = 0;
  performance.now = () => real() + (extra += cost);
};

test("After a long way in a moment the screen stays dark until the street is there", async ({ game: { page, ok } }) => {
  test.setTimeout(600_000);
  await page.evaluate(slow, 12);
  await page.evaluate(() => calm()); // the title has looked at the river until now
  // the places of the map, those that are far from each other
  const places = await page.evaluate(() => {
    const far = [];
    for (const [name, x, z] of UIX.spots())
      if (far.every(([, a, b]) => Math.hypot(x - a, z - b) > 2500)) far.push([name, x, z]);
    return far.slice(0, 7).concat([["The middle of town", -300, -745]]);
  });
  ok("many places", places.length > 5, places);
  for (const [name, x, z] of places) {
    const arrived = await page.evaluate(
      async ([x, z]) => {
        if (G.p.veh) G.exit();
        Object.assign(G.p, { x, z });
        const dark = () => document.getElementById("fade").classList.contains("on") || !G.w.ready(G.p.x, G.p.z);
        let i = 0;
        for (FRAME(); i < 3000 && dark(); i++) {
          FRAME();
          if (i % 10 === 0) await new Promise((r) => setTimeout(r, 15));
        }
        const pictures = i;
        calm();
        return { pictures, missing: MISSING(100) };
      },
      [x, z],
    );
    ok(`${name}: it gets light again`, arrived.pictures < 3000, arrived);
    ok(`${name}: nothing is missing`, !arrived.missing.length, arrived);
  }
});

test("The ground comes late at the very start: the screen gets light when it is there", async ({
  game: { page, ok },
}) => {
  const seen = await page.evaluate(async () => {
    const dark = () => document.getElementById("fade").classList.contains("on");
    const { ready } = G.w;
    G.w.ready = () => false;
    for (let i = 0; i < 20; i++) FRAME();
    const before = dark();
    G.w.ready = ready;
    for (let i = 0; i < 3000 && dark(); i++) {
      FRAME();
      if (i % 10 === 0) await new Promise((r) => setTimeout(r, 15));
    }
    return { before, after: dark() };
  });
  ok("dark without ground, light with it", seen.before && !seen.after, seen);
});

test("Roads that are built while you play are cut into squares", async ({ game: { page, ok } }) => {
  test.setTimeout(300_000);
  await page.evaluate(slow, 1);
  const missing = await page.evaluate(async () => {
    await tp(-300, -745);
    await GRAPHICS("eco");
    VIEW.rush = 0;
    for (let i = 0; i < 400 && (i < 5 || VIEW.jobs.length); i++) {
      VIEW.update(G.p.x, G.p.z, 0.03);
      VIEW.render(0.03); // this gives the numbers to the graphics chip
    }
    return MISSING(100);
  });
  ok("nothing is missing, and every big road is cut", !missing.length, missing);
});

test("The street already stands when the screen gets light after another setting", async ({ game: { page, ok } }) => {
  test.setTimeout(300_000);
  const missing = await page.evaluate(async () => {
    await tp(-300, -745);
    await GRAPHICS("eco");
    return MISSING(100);
  });
  ok("nothing is missing", !missing.length, missing);
});
