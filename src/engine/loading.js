// The loading bar. It moves only when something has really arrived or has really been built, and it says 100% only when all of
// it has: nothing is fetched or built behind the start screen.

/** What has to be ready, in the order in which it is named on the screen. The numbers are its share of the bar. */
export const PARTS = {
  map: [6, "Loading the real map"],
  people: [7, "Loading the people"],
  vehicles: [2, "Loading the vehicles"],
  sounds: [4, "Loading the sounds"],
  voices: [20, "Loading the voices"],
  clothes: [5, "Dressing the people"],
  streets: [16, "Building the houses"],
  picture: [10, "Preparing the graphics"],
};

export class Loading {
  /** `show(percent, text)` is called whenever one of the two changes. */
  constructor(show, parts = PARTS) {
    this.show = show;
    this.parts = parts;
    this.part = Object.fromEntries(Object.keys(parts).map((name) => [name, 0]));
    this.all = Object.values(parts).reduce((sum, [share]) => sum + share, 0);
    this.tell();
  }

  /** This much of a part is there, from 0 to 1. It never goes back, and only `done` finishes it. */
  reach(name, share) {
    this.part[name] = Math.max(this.part[name], Math.min(share || 0, 0.99));
    this.tell();
  }

  done(name) {
    this.part[name] = 1;
    this.tell();
  }

  get percent() {
    if (!this.next) return 100;
    let sum = 0;
    for (const name in this.parts) sum += this.parts[name][0] * this.part[name];
    return Math.min(99, Math.floor((sum / this.all) * 100));
  }

  /** The first part that is not finished. */
  get next() {
    return Object.keys(this.parts).find((name) => this.part[name] < 1);
  }

  tell() {
    const { percent, next } = this;
    const text = next ? this.parts[next][1] : "Ready";
    if (percent === this.percentShown && text === this.textShown) return;
    this.percentShown = percent;
    this.textShown = text;
    this.show(percent, text);
  }
}

const running = new Set();

/** Remembers work that the scenery started by itself, for example a picture that is still on its way. */
export function underway(promise) {
  running.add(promise);
  const over = () => running.delete(promise);
  promise.then(over, over);
  return promise;
}

export const idle = () => running.size === 0;
