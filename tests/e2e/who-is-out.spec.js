// The right people and vehicles at the right place and time, and people who look after themselves.
import { test } from "./support/game.js";

test("Nobody strolls through the jungle", async ({ game: { page: p, ok } }) => {
  const r = await p.evaluate(async () => {
    const { landAt } = await import("/src/people/whoIsOut.js"),
      wild = (o) => landAt(G.w, o.x, o.z) === "wild",
      stay = () => ((G.p.hp = 100), false),
      out = {};
    G.p.god = 1;
    G.weather.set("dry");
    G.time = 10;
    await tp(3206, 14284); // a track in the national park
    sim(20, stay);
    out.park = [G.peds.length, G.vehicles.filter((v) => v.drv).map((v) => v.k)];
    out.guests = G.vehicles.find((v) => v.k === "gypsy" && v.drv)?.guests?.length;
    G.time = 23;
    for (const v of [...G.vehicles]) G.removeVehicle(v);
    sim(10, stay);
    out.night = G.vehicles.filter((v) => v.drv).length;
    // where a village road goes into the forest
    G.time = 11;
    await tp(3841, 11530);
    const long = new Map(); // how many seconds somebody has been in there
    let rickshaws = 0;
    sim(60, (i) => {
      stay();
      if (i % 30) return;
      for (const o of G.peds) long.set(o, !o.quest && wild(o) ? (long.get(o) || 0) + 1 : 0);
      out.edge = Math.max(out.edge || 0, ...long.values());
      rickshaws = Math.max(
        rickshaws,
        G.vehicles.filter((v) => v.drv && /safari|bmx|tractor/.test(v.k) && wild(v)).length,
      );
    });
    out.rickshaws = rickshaws;
    return out;
  });
  ok("nobody is on foot in the national park", r.park[0] === 0, r);
  ok("only jeeps with tourists drive there", r.park[1].length > 0 && r.park[1].every((k) => k === "gypsy"), r);
  ok("the jeep has guests", r.guests > 1, r);
  ok("the park is closed at night", r.night === 0, r);
  ok("walkers and rickshaws turn back where the forest begins", r.edge < 12 && r.rickshaws === 0, r);
});

test("People fear big animals, rain and the night", async ({ game: { page: p, ok } }) => {
  const r = await p.evaluate(async () => {
    const out = {};
    G.weather.set("dry");
    G.weather.rain = 0;
    G.time = 12;
    await tp(-120, -424);
    G.p.god = 1;
    const o = G.addPed(G.p.x + 14, G.p.z, 1),
      a = G.addAnimal("rhino", o.x + 6, o.z, { fix: 1 });
    a.quest = 1;
    G.stepAnimals = () => {}; // it only stands there
    a.on = 1;
    sim(4);
    out.rhino = Math.hypot(o.x - a.x, o.z - a.z);
    delete G.stepAnimals;
    G.dropAnimal(a);

    const cars = () => G.vehicles.filter((v) => v.drv).length;
    out.day = [G.peds.filter((q) => !q.post).length, cars(), G.peds.filter((q) => q.post).length];
    const deer = G.addAnimal("deer", G.p.x + 28, G.p.z, { fix: 1 });
    deer.on = 1;
    G.startle(32);
    out.deer = deer.fear > 0;
    G.dropAnimal(deer);

    G.peds.forEach((q, i) => (q.sp = 1.3 + ((i % 10) + 0.5) * 1e-4)); // it decides who has one: seven of ten
    G.weather.rain = 1;
    G.weather.set("rain");
    sim(3);
    const walking = G.peds.filter((q) => !q.post && !q.dead && !q.quest);
    out.umbrellas = [walking.filter((q) => q.brolly).length, walking.length];
    G.weather.set("dry");
    G.weather.rain = 0;
    sim(2);
    out.away = G.peds.filter((q) => q.brolly).length;

    G.time = 2;
    for (const q of G.peds.splice(0)) q.m.removeFromParent();
    for (const v of [...G.vehicles]) if (v.drv) G.removeVehicle(v);
    await tp(-120, -424);
    out.night = [G.peds.filter((q) => !q.post).length, cars(), G.peds.filter((q) => q.post).length];
    return out;
  });
  ok("they run from a rhino", r.rhino > 12, r);
  ok("a horn drives the deer away", r.deer, r);
  ok("most of them carry an umbrella in the rain", r.umbrellas[0] > r.umbrellas[1] * 0.4, r);
  ok("and close it afterwards", r.away === 0, r);
  ok("at two in the morning the town sleeps", r.night[0] < 4 && r.night[1] < r.day[1] / 2 && r.night[2] === 0, r);
});
