// What the running game throws away: bytes per frame and the lines that ask for them.
//   node scripts/dev/allocations.js [high|medium|low] [on foot: foot]
import { openGame } from "./open-game.js";

const FRAMES = 400;
const [level = "medium", how = "drive"] = process.argv.slice(2);
const { page, close } = await openGame({ graphics: level, width: 200, height: 120 });
await page.evaluate(async (drive) => {
  VIEW.rush = 1;
  for (let i = 0; i < 150; i++) {
    STEP(1 / 60);
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
  VIEW.rush = 0;
  if (drive) {
    const v = G.addVehicle("suv", G.p.x + 2, G.p.z, 0);
    G.enter(v);
  }
}, how === "drive");
const cdp = await page.context().newCDPSession(page);
await cdp.send("HeapProfiler.collectGarbage");
await cdp.send("HeapProfiler.startSampling", {
  samplingInterval: 512,
  includeObjectsCollectedByMajorGC: true,
  includeObjectsCollectedByMinorGC: true,
});
await page.evaluate(async (frames) => {
  for (let i = 0; i < frames; i++) {
    STEP(1 / 60);
    if (i % 10 === 0) {
      VIEW.render(1 / 60);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
}, FRAMES);
const { profile } = await cdp.send("HeapProfiler.stopSampling");
const sites = new Map();
let total = 0;
const made = new Map(); // three.js objects, arrays and pieces of text, with the line that asked for them
const walk = (node, from = "") => {
  const { functionName, url, lineNumber } = node.callFrame;
  const site = `${functionName || "(anonymous)"} ${url.split("/").slice(-2).join("/").split("?")[0]}:${lineNumber + 1}`;
  sites.set(site, (sites.get(site) || 0) + node.selfSize);
  total += node.selfSize;
  if (
    node.selfSize &&
    /^(Vector[234]|Matrix[34]|Quaternion|Euler|Color|Box3|Sphere|\w*Geometry|\w*Array|join|replace|concat|toFixed|toString|clone)$/.test(
      functionName,
    )
  )
    made.set(`${functionName} < ${from}`, (made.get(`${functionName} < ${from}`) || 0) + node.selfSize);
  for (const child of node.children) walk(child, site);
};
walk(profile.head);
console.log(`${level}, ${how}: ${(total / FRAMES / 1024).toFixed(1)} KB a frame`);
for (const [site, bytes] of [...sites].sort((a, b) => b[1] - a[1]).slice(0, 40))
  console.log(`${(bytes / FRAMES).toFixed(0).padStart(7)} B  ${site}`);
console.log("made of three.js objects, arrays and text:");
for (const [site, bytes] of [...made].sort((a, b) => b[1] - a[1]).slice(0, 40))
  console.log(`${(bytes / FRAMES).toFixed(0).padStart(7)} B  ${site}`);
await close();
