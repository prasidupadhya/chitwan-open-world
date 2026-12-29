import { test } from "./support/game.js";

test("A friend who comes along", async ({ game: { page: p, ok } }) => {
  const R = await p.evaluate(async () => {
    // a friend comes along: into a restaurant (sits opposite, eats), out again, onto a bike, into a car, to a tea stall
    const p = G.p,
      T = G.talk,
      out = {};
    p.god = 1;
    UIX.instant = 1;
    p.money = 50000;
    const st = (n, f) => {
      for (let i = 0; i < n; i++) {
        STEP ? STEP(1 / 30) : G.step(1 / 30);
        if (f && f()) return i;
      }
      return -1;
    };
    const rr = VIEW.renderer.render.bind(VIEW.renderer);
    VIEW.renderer.render = () => {};
    const q = G.places.list.find((q) => q.n === "KFC") || G.places.list.find((q) => q.k === "eat");
    await G.w.ensure(q.x, q.z);
    G.p.x = q.x + q.dx * 1.2;
    G.p.z = q.z + q.dz * 1.2;
    p.y = G.w.surface(p.x, p.z);
    const c = G.addPed(p.x + 1, p.z + 0.5, 1);
    c.fear = 0;
    st(3);
    T.open(c);
    T.stroll();
    out.name = T.who(c);
    out.walk = [T.walk, c.follow];
    G.places.enter("eat", q);
    st(2);
    const R = G.places.room;
    out.guest = !!R?.guest;
    out.menu = R.menu.k + ": " + R.menu.L.map((f) => f.n + " " + f.c).join(", ");
    // walk to the counter; the friend must come along
    p.x = R.ox + 0.4;
    p.z = R.oz + 5.4;
    st(150);
    const g = R.guest;
    out.near = +Math.hypot(p.x - R.ox - g.x, p.z - R.oz - g.z).toFixed(2);
    G.places.order(R);
    const say = (n) => {
      for (let i = 0; i < 500 && !T.L && T.o; i++) G.step(1 / 30);
      if (!T.o) return "closed";
      const k = typeof n === "number" ? n : T.L.findIndex((l) => l[0].startsWith(n));
      if (k < 0) return "no " + n + " in " + T.L.map((l) => l[0]).join("|");
      T.choose(k);
      return 1;
    };
    const m0 = p.money;
    out.say = [say(0)];
    for (let i = 0; i < 500 && !T.L && T.o; i++) G.step(1 / 30);
    if (T.L?.[0]?.[0].startsWith("Make")) out.say.push(say(0));
    out.say.push(say("That's"));
    for (let i = 0; i < 900 && T.o; i++) G.step(1 / 30);
    st(20);
    out.paid = m0 - p.money;
    out.first = R.menu.L[0].c;
    out.pose = [p.pose, g.st, !!g.eat || !!g.meal];
    out.across = [+(p.x - R.ox - g.x).toFixed(2), +(p.z - R.oz - g.z).toFixed(2)];
    let ate = 0,
      bites = 0;
    const t = st(1800, () => {
      if (g.meal) ate = 1;
      return !G.places.meal && g.st === "guest" && !g.meal;
    });
    out.meal = [ate, +(t / 30).toFixed(1), p.pose, g.st];
    st(60);
    G.places.leave();
    st(3);
    out.outside = [
      !!G.places.room,
      G.peds.includes(c),
      +Math.hypot(c.x - p.x, c.z - p.z).toFixed(1),
      T.walk,
      T.o === c,
      c.m.parent === G.scene,
    ];
    // bike, then car
    for (const k of ["bike", "hatch", "jetski", "tractor"].slice(0, 2)) {
      const v = G.addVehicle(k, p.x + 2, p.z, 0, null);
      v.keep = 1;
      st(5);
      G.enter(v);
      st(30);
      const w = c.m.getWorldPosition(new c.m.position.constructor());
      out[k] = [
        p.pal === c,
        c.m.parent === v.m,
        G.peds.includes(c),
        +Math.hypot(w.x - v.x, w.z - v.z).toFixed(2),
        +(w.y - v.y).toFixed(2),
      ];
      G.exit();
      st(10);
      out[k].push(p.pal, G.peds.includes(c), c.m.parent === G.scene, T.o === c && T.walk);
      G.removeVehicle(v);
    }
    // tea stall
    const s = G.stalls.list.filter((s) => s.k === "chiya").map((s) => s);
    let S = null;
    for (const x of s) {
      await G.w.ensure(x.x, x.z);
      p.x = x.x;
      p.z = x.z;
      p.y = G.w.surface(p.x, p.z);
      G.stalls.pitch(x);
      if (!x.wait && x.dx) {
        S = x;
        break;
      }
    }
    if (S) {
      p.x = S.x + S.dx * 1.15;
      p.z = S.z + S.dz * 1.15;
      p.y = G.w.surface(p.x, p.z);
      c.x = p.x + 1.4;
      c.z = p.z + 0.8;
      c.y = p.y;
      T.again(c);
      st(40);
      G.stalls.use();
      out.stall = [T.o?.role, T.with === c];
      say(0);
      say("That's");
      for (let i = 0; i < 900 && T.o?.role; i++) G.step(1 / 30);
      st(10);
      out.stall.push(!!c.meal, p.pose);
      const t2 = st(1500, () => !c.meal && !p.pose);
      st(30);
      out.stall.push(+(t2 / 30).toFixed(1), T.o === c, T.walk);
    }
    T.end();
    out.end = c.follow;
    return out;
  });
  ok("a friend walks in with you and stays near", R.guest && R.near < 2.2, [R.guest, R.near]);
  ok(
    "sits opposite you, eats, you pay for both",
    R.pose[0] === "eat" &&
      R.pose[1] === "sit" &&
      R.across[0] === 0 &&
      Math.abs(R.across[1] + 1.44) < 0.02 &&
      R.meal[0] &&
      R.paid > R.first,
    [R.pose, R.across, R.meal, R.paid],
  );
  ok(
    "leaves with you and walks on",
    !R.outside[0] && R.outside[1] && R.outside[2] < 3 && R.outside[3] && R.outside[4] && R.outside[5],
    R.outside,
  );
  ok(
    "rides on the bike and in the car, and gets off again",
    ["bike", "hatch"].every(
      (k) => R[k][0] && R[k][1] && !R[k][2] && R[k][3] < 1.6 && R[k][5] === null && R[k][6] && R[k][7] && R[k][8],
    ),
    [R.bike, R.hatch],
  );
  ok("eats beside you at the tea stall", R.stall?.[1] && R.stall[2] && R.stall[5], R.stall);
});
