import { describe, expect, it } from "vitest";
import { Loading, PARTS, idle, underway } from "../../src/engine/loading.js";

describe("the loading bar", () => {
  it("says 100 only when every part is done, and never goes back", () => {
    const seen = [];
    const bar = new Loading((percent, text) => seen.push([percent, text]));
    for (const name of Object.keys(PARTS).reverse()) {
      for (const share of [0.2, 0.7, 0.4, 1]) bar.reach(name, share);
      expect(bar.percent, `${name} has arrived, but is not ready`).toBeLessThan(100);
      bar.done(name);
      bar.reach(name, 0.1); // a second try of a file that is there
    }
    expect(seen.at(-1)).toEqual([100, "Ready"]);
    expect(seen.filter(([percent]) => percent === 100)).toHaveLength(1);
    const percents = seen.map(([percent]) => percent);
    expect(percents).toEqual([...percents].sort((a, b) => a - b));
  });

  it("names what is still missing", () => {
    let text;
    const bar = new Loading((_, now) => (text = now));
    expect(text).toBe("Loading the real map");
    bar.done("people");
    expect(text).toBe("Loading the real map");
    bar.done("map");
    expect(text).toBe("Loading the vehicles");
  });

  it("knows about work in the background, also when it fails", async () => {
    let fail;
    const work = underway(new Promise((_, reject) => (fail = reject)));
    expect(idle()).toBe(false);
    fail(Error("no network"));
    await work.catch(() => {});
    await Promise.resolve();
    expect(idle()).toBe(true);
  });
});
