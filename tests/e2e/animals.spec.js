import { test } from "./support/game.js";

test("Animals walk, attack and carry you", async ({ game: { page: p, ok } }) => {
  for (const k of ["tiger", "rhino"]) {
    const r = await p.evaluate(async (k) => {
      const a = near(k);
      await tp(a.x + (k === "rhino" ? 9 : 14), a.z);
      a.calm = 0;
      let hits = 0,
        h = 100;
      const t = sim(75, () => {
        if (G.p.hp < h - 5) hits++;
        h = G.p.hp;
        return G.p.mode === "dead";
      });
      return [t, hits];
    }, k);
    ok(`${k} hunts and kills a standing player`, r[0] > 0, { seconds: r[0], hits: r[1] });
    await p.waitForTimeout(3800);
    ok(
      "  respawn at hospital",
      await p.evaluate(async () => G.p.mode === "foot" && Math.hypot(G.p.x - 985, G.p.z - 700) < 90),
    );
  }
  const d = await p.evaluate(async () => {
    const o = {};
    for (const k of ["tiger", "rhino", "elephant", "cow"]) {
      const a = near(k);
      a.hp = a.s.hp;
      await tp(a.x + a.s.r + 1.2, a.z);
      a.y = G.w.height(a.x, a.z);
      sim(0.1);
      a.mad = 0;
      a.daze = 10;
      // E takes what is nearest: nothing else may stand here
      for (const v of [...G.vehicles]) G.removeVehicle(v);
      for (const b of G.animals) if (b !== a && G.dist(b) < 20) b.x += 40;
      G.use();
      const on = G.p.mount === a,
        x = a.x,
        z = a.z;
      let dist = 0,
        px = x,
        pz = z;
      G.input.y = 1;
      G.input.keys.ShiftLeft = 1;
      let thrown = -1;
      const T = sim(130, (i) => {
        if (i % 15 === 0) {
          for (const v of [...G.vehicles]) G.removeVehicle(v);
          for (const q of G.peds) q.x = 9e3;
        }
        if (i < 240) {
          dist += Math.hypot(a.x - px, a.z - pz);
          px = a.x;
          pz = a.z;
          G.p.stam = 100;
        }
        if (i % 90 === 0) G.camYaw += 2;
        if (!G.p.mount) {
          thrown = i / 30;
          return 1;
        }
      });
      o[k] = [on, Math.round((dist / 8) * 10) / 10, thrown | 0];
      if (G.p.mount) G.dismount();
    }
    return o;
  });
  ok(
    "riding: all mountable, fast, wild ones buck you",
    Object.values(d).every((a) => a[0] && a[1] > 1.5) && d.tiger[2] > 20 && d.rhino[2] > 20 && d.elephant[2] === -1,
    d,
  );
  ok(
    "dart gun dazes a tiger",
    await p.evaluate(async () => {
      const a = near("tiger");
      a.hp = 170;
      a.daze = 0;
      let hit = 0;
      for (let k = 0; k < 12 && !hit; k++) {
        const an = k * 0.52;
        await tp(a.x + Math.cos(an) * 6, a.z + Math.sin(an) * 6);
        G.p.god = 1;
        sim(0.07);
        a.mad = 0;
        G.p.weapon = 2;
        G.p.darts = 9;
        G.p.cd = 0;
        G.p.aim = 2;
        const P = G.p;
        G.camYaw = Math.atan2(P.x - a.x, P.z - a.z);
        G.camPitch = 0.08;
        for (let i = 0; i < 8; i++) {
          G.camera(0.1);
        }
        VIEW.cam.lookAt(a.x, a.y + 0.8, a.z);
        VIEW.cam.updateMatrixWorld();
        G.attack();
        sim(0.4, () => a.daze > 0); // the dart flies
        hit = a.daze > 0;
      }
      return hit;
    }),
  );
  await p.evaluate(async () => {
    const a = near("tiger");
    a.daze = 5;
    await tp(a.x + 1.5, a.z);
    G.p.god = 1;
    sim(0.05);
    a.daze = 5;
    G.use();
    G.camYaw = a.yaw + 2.5;
    G.camPitch = 0.08;
  });

  await p.evaluate(async () => {
    G.dismount();
    const a = near("rhino");
    await tp(a.x + 7, a.z + 5);
    a.calm = 0;
    G.camYaw = Math.atan2(G.p.x - a.x, G.p.z - a.z);
    G.camPitch = 0.1;
  });
});
