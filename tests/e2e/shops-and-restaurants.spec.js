// Helpers that this test puts into the page:
/* global at, goto, nth, say */
import { test } from "./support/game.js";

test("Going in, ordering, eating, buying, leaving", async ({ game: { page: p, ok } }) => {
  const T = (n, f, c) => p.evaluate(f).then((x) => ok(n, c(x), x));
  await p.evaluate(async () => {
    UIX.instant = 1;
    window.nth = (n) => {
      const b = [...document.querySelectorAll("#gcars button:not(:disabled)")][n];
      b.focus(); // choose it, then take it, as with the keys
      b.click();
      return b.textContent;
    };
    window.at = (k, i = 0) => G.places.list.filter((q) => q.k === k)[i];
    window.say = async (...W) => {
      const q = G.talk;
      for (const w of W) {
        for (let i = 0; i < 400 && !q.L && q.o; i++) STEP(0.05);
        if (!q.o) return "closed";
        const i = typeof w === "number" ? w : q.L.findIndex((l) => l[0].startsWith(w));
        if (i < 0) return "no " + w;
        q.choose(i);
      }
      for (let i = 0; i < 400 && q.o; i++) STEP(0.05);
      return "ok";
    };
    window.goto = async (q) => {
      await tp(q.x, q.z);
      sim(0.1);
    };
  });
  await T(
    "real places you can enter",
    async () => {
      const c = {};
      for (const q of G.places.list) c[q.k] = (c[q.k] || 0) + 1;
      let bad = 0;
      for (const q of G.places.list) {
        const o = { x: q.x + q.dx * 0.5, z: q.z + q.dz * 0.5 };
        if (G.w.push(o, 0.3, q.y + 0.3) && Math.hypot(o.x - q.x, o.z - q.z) > 1.6) bad++;
      }
      return { ...c, blocked: bad };
    },
    (x) => x.eat === 10 && x.bikes === 1 && x.cars === 1 && x.clothes === 10 && x.blocked === 0,
  );
  await T(
    "restaurant: walk in, order, sit, eat, leave",
    async () => {
      const q = G.places.list
        .filter((q) => q.k === "eat" && q.n !== "KFC")
        .find(
          (q) =>
            G.places.menu(q).L.some((dish) => dish.id === "dal") &&
            !G.places.list.some((o) => o !== q && Math.hypot(o.x - q.x, o.z - q.z) < 4),
        );
      await goto(q);
      const s1 = G.prompt();
      G.use();
      G.p.hp = 30;
      const m = G.p.money;
      sim(0.2);
      G.camYaw = Math.PI;
      G.input.y = 1;
      sim(3);
      G.input.y = 0;
      const deep = G.p.z - G.places.room.oz;
      G.places.order(G.places.room);
      await say("Dal bhat", "That's");
      sim(1);
      const pose = G.p.pose;
      sim(26);
      const r = [s1, +deep.toFixed(1), pose, Math.round(G.p.hp), m - G.p.money, G.p.power > 200, G.p.pose];
      G.p.x = G.places.room.ox;
      G.p.z = G.places.room.oz + 0.5;
      const s2 = G.prompt();
      G.use();
      sim(0.1);
      return [...r, s2, !G.places.room, +G.dist(q).toFixed(1)];
    },
    (x) =>
      x[1] > 4 &&
      x[1] < 6.4 &&
      x[2] === "eat" &&
      x[3] === 100 &&
      x[4] > 250 &&
      x[4] < 420 &&
      x[5] &&
      !x[6] &&
      x[7] === "Leave" &&
      x[8] &&
      x[9] < 1,
  );
  await T(
    "clothes shop: buy an outfit and wear it",
    async () => {
      await goto(at("clothes"));
      G.use();
      sim(0.1);
      const m = G.p.money,
        a = G.p.mesh;
      G.places.shop(G.places.room);
      const n = nth(0);
      sim(0.1);
      const o = [n, m - G.p.money, G.p.mesh !== a, G.places.wear, G.p.mesh.parent !== null];
      G.places.leave();
      return o;
    },
    (x) => x[1] === 900 && x[2] && x[3] === "swim" && x[4],
  );
  await T(
    "cannot buy what you cannot afford",
    async () => {
      await goto(at("cars"));
      G.use();
      sim(0.1);
      G.p.money = 1000;
      const n = G.home.count();
      G.places.buy("ev", G.places.room);
      const o = [G.p.money, G.home.count() - n, !!G.places.room];
      G.places.leave();
      return o;
    },
    (x) => x[0] === 1000 && x[1] === 0 && x[2],
  );
  await T(
    "showroom: buy a car, choose colour, drive it out",
    async () => {
      G.p.money = 5e6;
      await goto(at("cars"));
      G.use();
      sim(0.1);
      const n = G.home.count();
      G.places.buy("ev", G.places.room);
      const c = nth(3);
      sim(0.3);
      return [c, 5e6 - G.p.money, G.p.veh?.k, G.home.count() - n, G.w.buildingAt(G.p.x, G.p.z) ? "in wall" : "clear"];
    },
    (x) => x[1] === 2900000 && x[2] === "ev" && x[3] === 1 && x[4] === "clear",
  );
  await T(
    "put it in your garage, walk in, and find car, bike and the new one",
    async () => {
      const v = G.p.veh,
        s = G.home.spot();
      v.x = s.x;
      v.z = s.z;
      v.v = 0;
      v.y = G.w.home.y;
      sim(0.2);
      G.use();
      sim(0.2);
      G.p.x = s.x;
      G.p.z = s.z;
      G.p.y = G.w.home.y;
      const pr = G.prompt();
      G.use();
      sim(0.2);
      const R = G.places.room,
        L = R.spots.map((s) => s.t).filter((t) => /Drive/.test(t));
      const q = R.spots.find((s) => /Atto/.test(s.t));
      q.f();
      sim(0.2);
      return [pr, L, G.p.veh?.k, !G.places.room];
    },
    (x) => x[1].length === 3 && x[2] === "ev" && x[3],
  );
  await T(
    "your room: wardrobe, bed, laptop",
    async () => {
      G.exit();
      const [X, Z] = G.w.home.at(-0.2, -3.6);
      await tp(X, Z, G.w.home.y + 0.75);
      sim(0.1);
      const pr = G.prompt();
      G.use();
      sim(0.1);
      const L = G.places.room.spots.map((s) => s.t);
      G.places.wardrobe();
      const own = document.querySelectorAll("#gcars button").length;
      nth(0);
      G.p.hp = 20;
      G.places.sleep();
      const o = [pr, L, own, G.places.wear, G.p.hp, G.time];
      G.places.leave();
      sim(0.1);
      return o;
    },
    (x) => x[1].length === 4 && x[2] === 5 && x[3] === "red" && x[4] === 100 && x[5] === 7,
  );
});
