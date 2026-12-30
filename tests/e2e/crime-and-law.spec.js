// Helpers that this test puts into the page:
/* global THREE_, fresh, stand */
import { test } from "./support/game.js";

test("What counts as a crime, and who sees it", async ({ game: { page: p, ok } }) => {
  const T = (n, f, c) => p.evaluate(f).then((x) => ok(n, c(x), x));
  await p.evaluate(async () => {
    window.fresh = async () => {
      for (const c of G.cops) G.scene.remove(c.m);
      G.cops = [];
      G.calls = [];
      G.kills = 0;
      for (const v of [...G.vehicles]) G.removeVehicle(v);
      for (const q of G.peds) G.scene.remove(q.m);
      G.peds = [];
      await tp(-52, -470);
      for (const q of G.peds) G.scene.remove(q.m);
      G.peds = [];
      G.p.god = 1;
      G.p.atk = null;
      G.p.cd = 0;
    };
    window.stand = (x, z) => {
      const o = G.addPed(x, z);
      o.stay = 1;
      o.hp = 60;
      return o;
    };
  });
  await T(
    "slapping someone, even with bystanders: no police",
    async () => {
      await fresh();
      const v = stand(G.p.x, G.p.z + 1.1);
      stand(G.p.x + 6, G.p.z + 5);
      G.p.yaw = 0;
      G.p.weapon = 0;
      G.attack();
      sim(1);
      const hp = v.hp;
      sim(12);
      return [hp, G.stars()];
    },
    (x) => x[0] < 60 && x[1] === 0,
  );
  await T(
    "the ninth punch knocks out somebody who lies on the ground, too",
    async () => {
      await fresh();
      const v = stand(G.p.x, G.p.z + 1.1);
      v.blows = 8;
      v.sleep = 2;
      G.how = "fist";
      G.hurt(v, 4, G.p.x, G.p.z, "player", 2.6);
      G.how = "";
      return [v.sleep, !!v.dead];
    },
    (x) => x[0] > 8 && !x[1],
  );
  await T(
    "knocking someone out with fists, no police watching: no star",
    async () => {
      await fresh();
      const v = stand(G.p.x, G.p.z + 1.1);
      stand(G.p.x + 6, G.p.z + 5);
      for (let i = 0; i < 24 && !(v.sleep > 8); i++) {
        G.p.x = v.x;
        G.p.z = v.z - 1.1;
        G.p.yaw = 0;
        G.attack();
        sim(0.6);
      }
      const out = v.sleep > 8;
      sim(9);
      return [out, !!v.dead, G.stars()];
    },
    (x) => x[0] && !x[1] && x[2] === 0,
  );
  await T(
    "khukuri kill with a witness: 1 star, after the phone call",
    async () => {
      await fresh();
      const v = stand(G.p.x, G.p.z + 1.1);
      stand(G.p.x + 6, G.p.z + 5);
      G.p.weapon = 1;
      for (let i = 0; i < 4 && !v.dead; i++) {
        G.p.x = v.x;
        G.p.z = v.z - 1.1;
        G.p.yaw = 0;
        G.attack();
        sim(0.7);
      }
      const early = G.stars();
      sim(8);
      return [!!v.dead, early, G.stars()];
    },
    (x) => x[0] && x[1] === 0 && x[2] === 1,
  );
  await T(
    "two slow cuts: the wounded person cannot run away, falls and dies on the ground",
    async () => {
      await fresh();
      const v = stand(G.p.x, G.p.z + 1.1),
        hit = () => {
          G.p.yaw = Math.atan2(v.x - G.p.x, v.z - G.p.z);
          G.attack();
        };
      v.stay = 0;
      hit();
      sim(1.8);
      const far = G.dist(v),
        up = !v.dead && !(v.sleep > 0);
      hit();
      sim(1.2);
      const down = v.sleep > 0;
      sim(8);
      const head = v.m.userData.rag.p[0].y - v.y;
      return [far, up, down, !!v.dead, head, G.kills];
    },
    (x) => x[0] < 2.4 && x[1] && x[2] && x[3] && x[4] < 0.6 && x[5] > 0.5,
  );
  await T(
    "same with nobody around: nobody reports it",
    async () => {
      await fresh();
      const v = stand(G.p.x, G.p.z + 1.1);
      G.populate = () => {};
      for (let i = 0; i < 4 && !v.dead; i++) {
        G.p.x = v.x;
        G.p.z = v.z - 1.1;
        G.p.yaw = 0;
        G.attack();
        sim(0.7);
      }
      sim(9);
      delete G.populate;
      return [!!v.dead, G.stars()];
    },
    (x) => x[0] && x[1] === 0,
  );
  await T(
    "stealing a bike in front of a police van: 1 star",
    async () => {
      await fresh();
      const q = G.w.nearestRoad(G.p.x, G.p.z, 2),
        v = G.addVehicle("bike", G.p.x + 1.5, G.p.z, 0, "npc");
      G.addVehicle("police", G.p.x + 14, G.p.z + 6, 0, "police");
      v.ri = q.r.i;
      v.fw = 1;
      v.d = 5;
      G.use();
      return [G.p.veh === v, G.stars()];
    },
    (x) => x[0] && x[1] === 1,
  );
  await T(
    "hitting an officer: 1 star with fists, 3 for killing",
    async () => {
      await fresh();
      const o = stand(G.p.x, G.p.z + 1.1);
      o.cop = 1;
      G.how = "fist";
      G.hurt(o, 5, G.p.x, G.p.z, "player");
      const a = G.stars();
      G.how = "gun";
      G.hurt(o, 500, G.p.x, G.p.z, "player");
      return [a, G.stars()];
    },
    (x) => x[0] === 1 && x[1] === 3,
  );
  await T(
    "feet stay planted: foot slip while walking",
    async () => {
      await fresh();
      G.camYaw = Math.PI;
      const B = G.p.mesh.userData.B,
        P = [
          ["tL", -0.07],
          ["tL", 0.1],
          ["tR", -0.07],
          ["tR", 0.1],
        ].map(([b, z]) => [b, new THREE_.Vector3(0, -0.075, z)]),
        at = () => {
          G.p.mesh.updateMatrixWorld(true);
          return P.map(([b, v]) => B[b].localToWorld(v.clone()));
        };
      G.input.y = 1;
      sim(2);
      let slip = 0,
        go = 0,
        n = 0,
        last = at(),
        px = G.p.x,
        pz = G.p.z;
      for (let i = 0; i < 240; i++) {
        G.step(1 / 120);
        const q = at(),
          k = q.reduce((m, a, j) => (a.y < q[m].y ? j : m), 0),
          g = Math.hypot(G.p.x - px, G.p.z - pz);
        px = G.p.x;
        pz = G.p.z;
        if (q[k].y - G.p.y < 0.02 && last[k].y - G.p.y < 0.02) {
          slip += Math.hypot(q[k].x - last[k].x, q[k].z - last[k].z);
          go += g;
          n++;
        }
        last = q;
      }
      G.input.y = 0;
      return [+(slip / go).toFixed(3), n];
    },
    (x) => x[0] < 0.12 && x[1] > 60,
  );
});
