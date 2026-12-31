import { test } from "./support/game.js";

// more names than the game has doors: the menu follows from the name alone
const NAMES = [
  "Mimosa Pizza",
  "Biryani halaal",
  "Tharu Kitchen",
  "Bajeko Sekuwa",
  "Zero degree frozen- Amul",
  "Chitwan Hankook Sarang Korean Restaurant",
  "Jumbo MoMo",
  "The Waffle House",
  "Amrit Misthanna Bhandar",
  "Bajeko Macha Mahal",
  "The Falcha and Pizza 91",
  "Black Forest Hakim Chowk",
  "Everest restaurant",
  "Coz Cafe",
  "Kripa Bakery Cafe",
];

test("Each real restaurant sells what its name says", async ({ game: { page: p, ok } }) => {
  // every kitchen follows the name over the door
  const R = await p.evaluate(async (names) => {
    const { FOOD } = await import("/src/gameplay/interiors.js"),
      real = G.places.list.filter((q) => q.k === "eat"),
      L = [...real, ...names.filter((n) => !real.some((q) => q.n === n)).map((n) => ({ ...real[0], n }))],
      M = L.map((q) => G.places.menu(q)),
      has = (n, ...ids) => {
        const i = L.findIndex((q) => q.n.includes(n));
        return ids.every((d) => M[i].L.some((f) => f.id === d));
      },
      not = (n, d) => !M[L.findIndex((q) => q.n.includes(n))].L.some((f) => f.id === d),
      V = (f) => /undefined|NaN/.test(JSON.stringify(f));
    return {
      n: L.length,
      few: M.filter((m) => m.L.length < 7).length,
      bad: FOOD.filter(V).length,
      lists: new Set(
        M.map((m) =>
          m.L.map((f) => f.id)
            .sort()
            .join(),
        ),
      ).size,
      dishes: new Set(M.flatMap((m) => m.L.map((f) => f.id))).size,
      dal: M.filter((m) => m.L.some((f) => f.id === "dal")).length,
      price: [Math.min(...M.flatMap((m) => m.L.map((f) => f.c))), Math.max(...M.flatMap((m) => m.L.map((f) => f.c)))],
      yes:
        has("Mimosa Pizza", "pizza", "cpizza") &&
        has("Biryani halaal", "biryani", "mbiryani") &&
        has("Tharu Kitchen", "ghonghi") &&
        has("Bajeko Sekuwa", "sekuwa") &&
        has("Amul", "icecream") &&
        has("Korean Restaurant", "kimbap") &&
        has("Jumbo MoMo", "momo", "jhol") &&
        has("Waffle House", "waffle") &&
        has("Misthanna", "jeri") &&
        has("Macha", "fishfry") &&
        has("Falcha", "samay", "pizza"),
      no:
        not("Mimosa Pizza", "dal") &&
        not("Amul", "taas") &&
        not("Black Forest", "momo") &&
        not("Korean Restaurant", "dal"),
    };
  }, NAMES);
  ok(
    "every restaurant has a full menu of its own",
    R.n > 20 && !R.few && !R.bad && R.lists > 18 && R.dishes > 60 && R.price[0] >= 20,
    R,
  );
  ok("the dishes follow the name", R.yes && R.no && R.dal < R.n / 2, [R.yes, R.no, R.dal]);
});

test("Exit to the start screen, with everything saved", async ({ game: { page: p, ok } }) => {
  await p.evaluate(() => {
    G.p.money = 54321;
    dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape" })); // the pause menu
  });
  const loaded = p.waitForEvent("load");
  await p.evaluate(() => {
    window.old = 1;
    document.getElementById("leave").click();
  });
  await loaded;
  await p.waitForFunction("window.G && !window.old", null, { timeout: 150_000, polling: 200 });
  const r = await p.evaluate(() => ({
    title: !document.getElementById("title").classList.contains("off"),
    again: !document.getElementById("again").hidden,
    money: G.p.money,
  }));
  ok("the start screen is there, and Continue goes on with the same money", r.title && r.again && r.money === 54321, r);
});
