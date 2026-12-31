import { test } from "./support/game.js";

test("Rain, puddles, fires and the paper round", async ({ game: { page: p, ok } }) => {
  // weather, roadside fires, the BMX and its newspapers
  const R = await p.evaluate(async () => {
    const o = {},
      W = G.weather,
      sm = (s, dt = 1 / 30) => {
        for (let i = 0; i < s / dt; i++) G.step(dt);
      };
    G.p.god = 1;
    W.set("auto");
    W.next = 0.05;
    W.left = 0;
    W.wet = 0;
    W.rain = 0;
    W.cloud = 0;
    G.view.sunDir.set(0.4, 0.8, 0.4); // streets dry by the height of the sun, and before the first picture there is none
    let wet = 0,
      rain = 0,
      stop = 0;
    for (let t = 0; t < 3600 * 5; t++) {
      W.step(1 / 10);
      wet = Math.max(wet, W.wet);
      rain = Math.max(rain, W.rain);
      if (rain > 0.9 && W.rain === 0 && !stop) stop = t;
      if (stop && W.wet < 0.02) {
        o.dryAfterMin = +((t - stop) / 600).toFixed(1);
        break;
      }
    }
    o.rain = rain;
    o.wet = wet;
    for (const m of ["dry", "wet", "rain", "auto"]) {
      W.set(m);
      sm(1);
    }
    W.set("dry");
    o.modes = Number.isFinite(W.wet + W.rain + W.cloud);
    const q = G.w.nearestRoad(-516, -899, 3);
    await G.w.ensure(q.x, q.z);
    G.p.x = q.x;
    G.p.z = q.z;
    G.p.y = G.w.surface(q.x, q.z);
    G.time = 19;
    sm(3);
    const s = G.fires.list.filter((s) => s.x).sort((a, b) => G.dist(a) - G.dist(b))[0];
    G.p.x = s.x + Math.sin(s.ry) * 1.5;
    G.p.z = s.z + Math.cos(s.ry) * 1.5;
    G.p.y = G.w.surface(G.p.x, G.p.z);
    sm(2);
    G.p.god = 0;
    G.p.hp = 40;
    o.prompt = G.prompt();
    G.use();
    sm(4);
    o.hp = Math.round(G.p.hp);
    o.pose = G.p.pose;
    G.input.y = 1;
    sm(0.5);
    G.input.y = 0;
    o.free = G.p.pose;
    G.p.god = 1;
    G.time = 12;
    sm(9);
    o.noon = s.on;
    G.time = 19;
    sm(9);
    o.evening = s.on;
    await G.w.ensure(-60, -423);
    const r = G.w.nearestRoad(-60, -423, 0);
    G.p.pose = null;
    G.p.x = r.x;
    G.p.z = r.z;
    G.p.y = G.w.surface(r.x, r.z);
    for (const v of [...G.vehicles]) if (!v.keep) G.removeVehicle(v);
    const v = G.addVehicle("bmx", r.x, r.z, 0);
    v.keep = 1;
    v.x = r.x;
    v.z = r.z;
    v.yaw = Math.atan2(r.dx, r.dz);
    G.enter(v);
    o.on = G.p.veh === v;
    G.input.y = 1;
    G.input.keys.ShiftLeft = 1;
    let top = 0;
    for (let i = 0; i < 8; i++) {
      sm(1);
      top = Math.max(top, v.v * 3.6);
    }
    o.kmh = Math.round(top);
    G.input.y = 0;
    G.input.keys.ShiftLeft = 0;
    const n = G.papers.L.length;
    G.input.fire = 1;
    sm(0.1);
    G.input.fire = 0;
    sm(2.5);
    o.thrown = G.papers.L.length - n;
    o.landed = G.papers.L.at(-1).landed;
    G.exit();
    sm(1);
    o.off = G.p.mode;
    return o;
  });
  ok(
    "a shower comes, wets the streets, and they dry again",
    R.rain > 0.9 && R.wet > 0.7 && R.dryAfterMin > 4 && R.dryAfterMin < 40 && R.modes,
    [R.rain, R.wet, R.dryAfterMin, R.modes],
  );
  ok(
    "you can warm yourself at a roadside fire and walk away",
    R.prompt === "Warm your hands" && R.hp > 50 && R.pose === "stand" && !R.free,
    [R.prompt, R.hp, R.pose, R.free],
  );
  ok("fires burn in the evening, not at noon", R.noon === 0 && R.evening > 0.9, [R.noon, R.evening]);
  ok(
    "the BMX rides at a real pace and papers fly and land",
    R.on && R.kmh > 22 && R.kmh < 42 && R.thrown === 1 && R.landed && R.off === "foot",
    [R.on, R.kmh, R.thrown, R.landed, R.off],
  );
});
