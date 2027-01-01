// Somebody presses everything, drives everything, gets hurt and wanted and jumps across the map. Whatever they do, the game
// goes on and every number stays a number. The choices are the same in every run, so a failure can be repeated.
import { lost } from "../support/lost.js";
import { test } from "./support/game.js";

test.describe.configure({ mode: "parallel" });

for (const [seed, graphics] of [
  [1, "low"],
  [2, "medium"],
  [3, "eco"],
  [4, "high"],
])
  test.describe(graphics, () => {
    test.use({ graphics });

    test(`Wild play number ${seed}`, async ({ game: { page, ok } }) => {
      test.setTimeout(600_000);
      await page.evaluate(async (seed) => {
        const { VEH } = await import("/src/vehicles/vehicleData.js");
        let state = seed * 7919 + 1;
        const chance = () => (state = (state * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
        const pick = (list) => list[Math.floor(chance() * list.length)];
        const KEYS =
          "KeyW KeyA KeyS KeyD Space ShiftLeft KeyE KeyC KeyF KeyQ KeyR KeyV KeyH KeyX KeyZ KeyG KeyT KeyB Digit1 Digit2 Digit3 Digit4 KeyP KeyM Escape Enter ArrowUp ArrowDown ArrowRight".split(
            " ",
          );
        const press = (code, type) => dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
        const held = new Set();
        window.WILD = async () => {
          const { p } = G;
          const what = chance();
          let did;
          if (what < 0.14) {
            const [name, x, z] = pick(UIX.spots());
            did = `goes to ${name}`;
            if (G.places.room) G.places.leave();
            await tp(x, z);
          } else if (what < 0.3) {
            const kind = pick(Object.keys(VEH));
            did = p.veh ? "gets out" : `gets into ${kind}`;
            if (p.veh) G.exit();
            else if (!G.places.room) G.enter(G.addVehicle(kind, p.x + 3, p.z, chance() * 6));
          } else if (what < 0.35) did = `time ${(G.time = chance() * 24)}`;
          else if (what < 0.4) did = `hurt ${(p.hp = Math.max(1, p.hp - chance() * 70))}`;
          else if (what < 0.44) did = `wanted ${(p.heat = chance() * 5)}`;
          else if (what < 0.47) {
            did = "a slow computer";
            for (let i = 0; i < 3; i++) FRAME(400);
          } else {
            const code = pick(KEYS);
            did = code;
            if (held.delete(code)) press(code, "keyup");
            else {
              press(code, "keydown");
              if (chance() < 0.45 && !/KeyP|KeyM|Escape/.test(code)) held.add(code);
              else {
                FRAME();
                FRAME();
                press(code, "keyup");
              }
            }
          }
          for (let i = 0; i < 12 + chance() * 30; i++) FRAME();
          await new Promise((resolve) => setTimeout(resolve));
          return did;
        };
      }, seed);
      const steps = [];
      for (let i = 0; i < 160; i++) {
        steps.push(await page.evaluate(() => WILD()));
        const nowhere = await page.evaluate(lost);
        ok(`step ${i}: everything has a place`, !nowhere.length, { nowhere, steps: steps.slice(-4) });
        if (nowhere.length) break;
      }
    });
  });
