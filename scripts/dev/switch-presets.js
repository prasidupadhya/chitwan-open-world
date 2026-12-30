// Low, High and Low again in the running game: what each setting keeps in the memory of the graphics chip, and that it gives it back.
//   node scripts/dev/switch-presets.js [low high low ...]
import { openGame } from "./open-game.js";

const levels = process.argv.length > 2 ? process.argv.slice(2) : ["low", "medium", "high", "low", "high", "low"];
const { page, errors, close } = await openGame({ graphics: levels[0], width: 320, height: 180 });
for (const level of levels) {
  const row = await page.evaluate(async (next) => {
    const t0 = performance.now();
    await window.GRAPHICS(next);
    const seconds = (performance.now() - t0) / 1000;
    VIEW.rush = 1;
    for (let i = 0; i < 400 && (i < 30 || !VIEW.settled()); i++) {
      STEP(1 / 60);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    VIEW.rush = 0;
    for (let i = 0; i < 12; i++) {
      STEP(1 / 60);
      VIEW.renderer.shadowMap.needsUpdate = true;
      VIEW.render(1 / 60);
    }
    const { memory, programs } = VIEW.renderer.info;
    return {
      level: next,
      preset: VIEW.gfx.preset,
      seconds: +seconds.toFixed(1),
      geometries: memory.geometries,
      textures: memory.textures,
      programs: programs.length,
      shadow: VIEW.sun.shadow.mapSize.x,
      post: VIEW.post?.constructor.name,
      things: VIEW.gfx.owned.size,
    };
  }, level);
  console.log(JSON.stringify(row));
}
for (const error of errors) console.log("ERROR", error);
await close();
