// Helpers that this test puts into the page:
/* global err, key, live */
import { test } from "./support/game.js";

test("Every bug that was fixed stays fixed", async ({ game: { page: p, ok } }) => {
  // one test for every bug that was found and fixed, so that it stays fixed
  const T = (n, f, c) =>
    p.evaluate(f).then(
      (x) => ok(n, c(x), x),
      (e) => ok(n, false, e.message.slice(0, 200)),
    );
  await p.evaluate(async () => {
    UIX.instant = 1;
    G.p.god = 1;
    VIEW.renderer.render = () => {};
    window.err = [];
    addEventListener("error", (e) => err.push(e.message));
    window.key = (c) => {
      dispatchEvent(new KeyboardEvent("keydown", { code: c, bubbles: true }));
      dispatchEvent(new KeyboardEvent("keyup", { code: c, bubbles: true }));
    };
    window.live = async (n) => {
      for (let i = 0; i < n; i++) {
        FRAME(33);
        await new Promise((r) => setTimeout(r, 2));
      }
    };
  });
  await T(
    "G opens the gestures and each one starts",
    async () => {
      await tp(300, 440);
      const o = [];
      for (let i = 0; i < 8; i++) {
        key("KeyG");
        await live(2);
        document.querySelectorAll("#gcars button")[i].click();
        await live(3);
        o.push(G.p.emote?.k);
        G.p.emote = null;
      }
      return o;
    },
    (x) => x.every(Boolean) && new Set(x).size === 8,
  );
  await T(
    "the laptop at home opens",
    async () => {
      const h = G.w.home.at(5, 12);
      G.places.enter("room", { n: "Your room", x: h[0], z: h[1], dx: 0, dz: 1 });
      sim(0.2);
      G.places.laptop();
      const n = document.querySelectorAll("#gcars button").length;
      UIX.closeGarage();
      G.places.leave();
      return n;
    },
    (x) => x === 4,
  );
  await T(
    "changing person while knocked down does not freeze the game",
    async () => {
      await tp(300, 440);
      G.tumble(4, 2, 0);
      sim(0.2);
      const d = G.p.down;
      G.places.be("richa");
      sim(1);
      G.places.be("saurav");
      return [d, G.p.down, G.p.mode];
    },
    (x) => x[0] && !x[1] && x[2] === "foot",
  );
  await T(
    "leaving or dying in the middle of a meal leaves nothing behind",
    async () => {
      const { TABLE } = await import("/src/gameplay/interiors.js"),
        q = G.places.list.find((q) => q.k === "eat"),
        go = async () => {
          await tp(q.x, q.z);
          G.places.enter("eat", q);
          sim(0.2);
          G.places.seat(G.places.room, [{ ...TABLE[0], c: 0 }]);
          sim(0.5);
        },
        st = () => [!!G.places.meal, !!G.places.room, G.p.pose || 0, G.p.mesh.children.length];
      await go();
      G.places.leave();
      sim(0.3);
      const a = st();
      await go();
      G.p.god = 0;
      G.die("WASTED");
      G.respawn("WASTED");
      G.p.god = 1;
      sim(0.3);
      return [a, st()];
    },
    (x) => x.every((a) => !a[0] && !a[1] && !a[2] && a[3] === 1),
  );
  await T(
    "climb out of the river onto the jetty",
    async () => {
      await tp(-404, -1307, 0);
      const P = G.p,
        l = Math.hypot(23, 5),
        dx = -23 / l,
        dz = -5 / l;
      P.x = -384 + dx * 20 - dz * 2.1;
      P.z = -1299 + dz * 20 + dx * 2.1;
      P.y = G.w.waterLevel(P.x, P.z) - 1.25;
      G.camYaw = Math.atan2(-dz, dx);
      P.yaw = G.camYaw + Math.PI;
      G.input.y = 1;
      sim(4, () => G.prompt() === "Climb out");
      G.input.y = 0;
      G.use();
      sim(1.5);
      return [!!G.w.buildingAt(P.x, P.z), P.swim, +(P.y - G.w.waterLevel(P.x, P.z)).toFixed(2)];
    },
    (x) => x[0] && !x[1] && x[2] > 0.3,
  );
  await T(
    "the ground is there after every trip, and the street is built before you see it",
    async () => {
      const o = [];
      for (const [x, z] of [
        [6330, 12990],
        [8300, 7376],
        [-430, -1240],
        [6500, 12190],
        [-489, -975],
        [985, 700],
      ]) {
        await tp(x, z);
        await live(50);
        for (let i = 0; i < 10 && !VIEW.settled(); i++) await live(50); // a slow computer needs longer to build
        const m = [...G.w.regions].filter(
          ([k, r]) => r.ras && G.w.regD(k, x, z) < 4000 && !VIEW.terrain.lay.has(k),
        ).length;
        o.push([m, VIEW.terrain.count > 30, VIEW.settled(), document.getElementById("fade").classList.contains("on")]);
      }
      return o;
    },
    (x) => x.every((a) => !a[0] && a[1] && a[2] && !a[3]),
  );
  await T(
    "eyes get used to the dark away from the lamps",
    async () => {
      const o = [];
      for (const [x, z] of [
        [-489, -975],
        [6330, 12990],
      ]) {
        await tp(x, z);
        G.time = 22;
        await live(140);
        o.push(+VIEW.renderer.toneMappingExposure.toFixed(2));
      }
      return o;
    },
    (x) => x[0] < 1.45 && x[1] > 1.9,
  );
  await T(
    "whoever drives sits down",
    async () => {
      const o = {};
      for (const k of ["safari", "tractor", "gypsy", "sedan", "bus", "motorboat"]) {
        const b = k === "motorboat";
        await tp(b ? -413 : 300, b ? -1312 : 440);
        const v = G.addVehicle(k, G.p.x + (b ? 0 : 2), G.p.z, 0, null);
        v.keep = 1;
        sim(0.1);
        G.enter(v);
        sim(1.2);
        o[k] = +G.p.mesh.userData.B.lL.rotation.x.toFixed(2);
        G.exit();
        G.removeVehicle(v);
      }
      return o;
    },
    (x) => Object.values(x).every((a) => a < -0.8),
  );
  await T(
    "Enter routes to Sauraha in either script, even beside the park gate",
    async () => {
      await tp(6330, 12990);
      UIX.openMap();
      try {
        const input = document.getElementById("find");
        return ["Sauraha", "सौराहा"].map((query) => {
          UIX.setWay(null);
          input.value = query;
          input.dispatchEvent(new Event("input"));
          input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
          return [UIX.wayName, UIX.way];
        });
      } finally {
        UIX.setWay(null);
        UIX.closeMap();
      }
    },
    (routes) => routes.every(([name, point]) => name === "Sauraha" && point?.[0] === 6477 && point[1] === 12404),
  );
  await T(
    "elephants keep their shape after you leave a place with an elephant statue",
    async () => {
      const statues = VIEW.props.find((q) => q.x === 6507 && q.z === 11953); // Hatti Chowk
      await tp(statues.x + 12, statues.z);
      for (let i = 0; i < 200 && !statues.o; i++) await live(5);
      const elephant = G.addAnimal("elephant", statues.x + 14, statues.z, { fix: 1 }).m.userData.mesh.geometry;
      let shown = 0,
        lost = 0;
      statues.o?.traverse((o) => (shown += o.geometry === elephant));
      elephant.addEventListener("dispose", () => lost++);
      await tp(-470, -900);
      for (let i = 0; i < 100 && statues.o; i++) await live(5);
      return { shown, gone: !statues.o, lost };
    },
    (x) => x.shown > 0 && x.gone && !x.lost,
  );
  await T(
    "no errors on the page",
    async () => err,
    (x) => !x.length,
  );
});
