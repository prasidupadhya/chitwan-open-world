// A rainy evening at the roadside: one controller sets the picture for each preset, and gives everything back at the end.
import { test } from "./support/game.js";

for (const [graphics, preset] of [
  ["low", "Low"],
  ["medium", "Medium"],
  ["high", "High"],
])
  test.describe(graphics, () => {
    test.use({ graphics });

    test(`A drive on a rainy evening on ${graphics}`, async ({ game: { page, ok } }) => {
      const r = await page.evaluate(async () => {
        const { dampU } = await import("/src/render/dampSurfaces.js");
        const { dofU } = await import("/src/render/depthOfField.js");
        const { MIST } = await import("/src/render/particles.js");
        const { wetU } = await import("/src/render/filmLook.js");
        const { glassU } = await import("/src/render/windscreen.js");
        const { gfx, scene, bg, renderer } = VIEW;
        gfx.frame = 99; // the clock is made up: the game must not find itself too slow and drop the mirror
        const road = G.w.nearestRoad(-300, -745, 2);
        const weather = (wet, rain) => {
          Object.assign(G.weather, { rain, wet, cloud: rain ? 1 : 0.1, bolt: 99 });
        };
        const drawn = () => {
          renderer.shadowMap.needsUpdate = true;
          VIEW.render(0.03);
        };
        const paintOf = (v) => {
          let found = null;
          v.m.traverse((o) => (found ||= o.material?.isMeshPhysicalMaterial ? o.material : null));
          return found;
        };
        await tp(road.x, road.z);
        VIEW.rush = 1;
        for (let i = 0; i < 60; i++) FRAME();

        const out = { preset: gfx.preset, sky: gfx.sky.maps.length };
        for (const v of [...G.vehicles]) G.removeVehicle(v);
        G.time = 18.1;
        G.weather.set("rain");
        weather(0, 0);
        const car = G.addVehicle("truck", road.x, road.z, Math.atan2(road.dx, road.dz), null);
        G.enter(car);
        G.arrive = null;
        FRAME();
        drawn();
        const paint = paintOf(car);
        out.dry = { damp: dampU.uDamp.value, rough: paint.clearcoatRoughness, wipers: glassU.uGlass.value.w };

        // rain, full throttle, a bend
        const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code }));
        key("keydown", "KeyW");
        let most = 0;
        let lean = 0;
        for (let i = 0; i < 160; i++) {
          weather(0.95, 1);
          if (i === 120) key("keydown", "KeyD");
          FRAME();
          const { aT, aS } = gfx.spray.pool.m.geometry.attributes;
          most = Math.max(most, aT.array.filter((t, n) => t > 0 && aS.array[n * 4 + 3] === MIST).length);
          lean = Math.max(lean, Math.abs(G.feel?.pitch.x || 0), Math.abs(G.feel?.roll.x || 0));
        }
        drawn();
        out.wet = {
          damp: dampU.uDamp.value,
          rough: paint.clearcoatRoughness,
          coat: paint.clearcoat,
          wipers: glassU.uGlass.value.w,
          spray: most,
          lean,
          fast: car.v,
          planar: !!gfx.mirror,
          soft: dofU.uDof.value.y,
          lut: !!gfx.fx.grade,
          pixels: wetU.uMir.value?.image?.width || 0,
          streaks: gfx.streaks.m.visible,
          glow: gfx.horizon.glow.geometry.instanceCount,
        };
        key("keyup", "KeyW");
        key("keyup", "KeyD");
        gfx.dofOn = false;
        for (let i = 0; i < 90; i++) FRAME();
        out.sharp = dofU.uDof.value.y;

        // the storm
        G.weather.bolt = 0;
        FRAME();
        gfx.strike(3);
        out.bolt = gfx.lightning.n;
        G.exit();
        FRAME();
        drawn();

        // everything the controller made goes back, and nothing it made stays in the scenes
        const before = { ...renderer.info.memory };
        const inScene = () => scene.children.length + bg.children.length + VIEW.actors.children.length;
        const things = inScene();
        gfx.dispose();
        out.freed = {
          textures: before.textures - renderer.info.memory.textures,
          geometries: before.geometries - renderer.info.memory.geometries,
          meshes: things - inScene(),
          left: gfx.owned.size,
        };
        gfx.dispose(); // twice does no harm
        return out;
      });
      const low = graphics === "low";
      ok("the setting has its preset", r.preset === preset, r.preset);
      ok("both evening skies are loaded", r.sky === 2, r.sky);
      ok("wetness reaches every surface", r.dry.damp < 0.05 && r.wet.damp > 0.8, r);
      ok("paint has lacquer, smoother in the rain", r.wet.coat > 0.3 && r.wet.rough < r.dry.rough - 0.05, r);
      ok("wipers start with the rain", !r.dry.wipers && r.wet.wipers === 1, r);
      ok("wheels throw water", r.wet.fast > 4 && r.wet.spray > 3, r.wet);
      ok("the body moves on its springs", r.wet.lean > 0.002 && r.wet.lean < 0.1, r.wet);
      ok("rain falls and the towns glow", r.wet.streaks && r.wet.glow > 10, r.wet);
      ok("only Low goes without a mirror", r.wet.planar === !low, r.wet);
      ok("only Low goes without a soft background", low ? r.wet.soft === 0 : r.wet.soft > 0.1, r.wet);
      ok("the soft background can be turned off", r.sharp === 0, r.sharp);
      ok("only Low goes without evening colours", r.wet.lut === !low, r.wet);
      ok("lightning strikes", r.bolt > 5, r.bolt);
      ok("all is given back", !r.freed.left && r.freed.textures > 8 && r.freed.geometries > 8, r.freed);
      ok("the meshes leave the scene", r.freed.meshes >= 8, r.freed);
    });
  });
