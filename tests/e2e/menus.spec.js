import { test } from "./support/game.js";

test("Each real restaurant sells what its name says", async ({ game: { page: p, ok } }) => {
  // every kitchen follows the name over the door
  const R = await p.evaluate(async () => {
    const { FOOD } = await import("/src/gameplay/interiors.js"),
      L = G.places.list.filter((q) => q.k === "eat"),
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
  });
  ok(
    "every restaurant has a full menu of its own",
    R.n > 200 && !R.few && !R.bad && R.lists > 150 && R.dishes > 70 && R.price[0] >= 20,
    R,
  );
  ok("the dishes follow the name", R.yes && R.no && R.dal < R.n / 3, [R.yes, R.no, R.dal]);
});
