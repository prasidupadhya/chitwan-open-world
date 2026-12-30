import { test } from "./support/game.js";

test("The map names the main places only, and the street you are in is always on the screen", async ({
  game: { page: p, ok },
}) => {
  const street = await p.evaluate(async () => {
    const road = G.w.roads.find((r) => r.name === "New Road" && r.len > 60) || G.w.roads.find((r) => r.name);
    const { x, z } = G.w.along(road, road.len / 2);
    await tp(x, z);
    UIX.loc = "";
    for (let i = 0; i < 45; i++) FRAME();
    const el = (id) => document.getElementById(id).textContent;
    return { road: road.name, shown: el("loc"), below: el("ward"), map: document.getElementById("map").className };
  });
  ok("the name of the street, with the map closed", street.shown === street.road && !/\bon\b/.test(street.map), street);
  ok("the ward on the line below", /Chitwan/.test(street.below), street);

  const map = await p.evaluate(() => {
    const words = [];
    const c = document.querySelector("#map canvas").getContext("2d");
    const { fillText } = c;
    c.fillText = function (text, ...rest) {
      words.push(text);
      return fillText.call(this, text, ...rest);
    };
    UIX.toggleMap(G, G.ms);
    for (const zoom of [1, 8, 20]) {
      UIX.zoom = zoom;
      UIX.drawBig();
    }
    UIX.toggleMap(G, G.ms);
    c.fillText = fillText;
    const roads = new Set(G.w.roads.map((r) => r.name));
    return [...new Set(words)].filter((word) => word.length > 1 && !roads.has(word));
  });
  const main = await p.evaluate(async () => {
    const { LANDMARKS } = await import("/src/gameplay/missions.js");
    return [...LANDMARKS.map(([name]) => name), "CHITWAN NATIONAL PARK"];
  });
  ok("no shops, stalls or offices by name", map.length > 5 && map.every((name) => main.includes(name)), map);
});
