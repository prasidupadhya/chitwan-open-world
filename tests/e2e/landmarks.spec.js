import { test } from "./support/game.js";

test("Chaubiskothi and the airport", async ({ game: { page: p, ok } }) => {
  const [A, B] = [
    await p.evaluate(async () => {
      const p = G.p,
        F = G.flights,
        out = { log: [] };
      p.god = 1;
      VIEW.renderer.render = () => {};
      await G.w.ensure(300, 1080);
      p.x = 330;
      p.z = 1125;
      p.y = G.w.surface(330, 1125);
      G.time = 10;
      G.weather?.set("dry");
      for (let i = 0; i < 30; i++) G.step(1 / 30);
      F.st = "away";
      F.t = 0;
      F.step(1 / 30);
      let last = F.st,
        t = 0,
        o = null,
        maxDec = 0,
        maxTurn = 0,
        sinkTD = null,
        ph = F.h,
        pv = F.v,
        jump = 0;
      const px = [F.x, F.z];
      const D = 1 / 30;
      const rec = () =>
        out.log.push([
          +t.toFixed(0),
          F.st,
          "s " + F.s.toFixed(0),
          "v " + (F.v * 3.6).toFixed(0) + "km/h",
          "h " + F.h.toFixed(1),
          "x " + F.x.toFixed(0) + " z " + F.z.toFixed(0),
        ]);
      rec();
      for (let i = 0; i < 30 * 620 && !(last === "away" && t > 5); i++) {
        const h = F.h,
          v = F.v,
          x = F.x,
          z = F.z,
          y = F.m.rotation.y;
        G.time = 10;
        F.step(D);
        t += D;
        if (h > 0 && F.h === 0 && F.st === "land") {
          sinkTD = +((h - 0) / D).toFixed(2);
          out.touch = { kmh: +(v * 3.6).toFixed(0), s: +F.s.toFixed(0), sink: out.lastSink };
        }
        if (F.st === "land" && F.h < 8 && F.h > 0) out.lastSink = +((h - F.h) / D).toFixed(2);
        if (F.h === 0 && F.st === "land") maxDec = Math.max(maxDec, (v - F.v) / D);
        if (F.st === last && F.st !== "away") {
          const d = Math.hypot(F.x - x, F.z - z);
          if (d > Math.max(3, F.v * D * 2.5)) jump = Math.max(jump, d);
          let dy = F.m.rotation.y - y;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          if (F.h === 0 && h === 0 && F.v > 0) maxTurn = Math.max(maxTurn, Math.abs(dy) / D);
        }
        if (F.st === "roll" && F.h > 0 && !out.lift) {
          out.lift = { kmh: +(F.v * 3.6).toFixed(0), s: +F.s.toFixed(0) };
        }
        if (F.st === "roll" && F.s > 1200 && !out.over) out.over = { h: +F.h.toFixed(0) };
        if (F.st !== last) {
          out.log.push("switch jump " + Math.hypot(F.x - x, F.z - z).toFixed(1));
          last = F.st;
          rec();
        }
      }
      out.maxDec = +maxDec.toFixed(1);
      out.maxTurnDeg = +(maxTurn * 57.3).toFixed(0);
      out.jump = +jump.toFixed(1);
      // is anything in the way of the taxi line? buildings, posts, fences
      return out;
    }),
    0,
  ];
  void B;
  ok(
    "the plane lands, taxis, parks and leaves at real speeds",
    A.touch.kmh > 150 &&
      A.touch.kmh < 200 &&
      A.lastSink > 0.3 &&
      A.lastSink < 1.5 &&
      A.touch.s < 300 &&
      A.lift.kmh > 160 &&
      A.lift.s < 1000 &&
      A.maxDec < 4.2 &&
      A.maxTurnDeg < 30 &&
      A.log.filter((l) => l[1] === "park").length === 1,
    [A.touch, A.lastSink, A.lift, A.maxDec, A.maxTurnDeg],
  );
});
