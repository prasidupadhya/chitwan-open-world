import "./styles/index.css";
// These two change how three.js builds every material, so they must run before any other file makes one.
import "./render/fog.js";
import "./world/streetLamps.js";
import { audio } from "./audio/audio.js";
import { retry } from "./engine/assets.js";
import { device, firstLevel } from "./engine/device.js";
import { FrameBudget } from "./engine/frameBudget.js";
import { Input } from "./engine/input.js";
import { load } from "./engine/loadWorld.js";
import { Loading, idle } from "./engine/loading.js";
import { keepOffline } from "./engine/offline.js";
import { fitPictures, preparePictures, startPictures } from "./engine/pictures.js";
import { Cool } from "./engine/powerSaver.js";
import { Game } from "./gameplay/game.js";
import { Missions } from "./gameplay/missions.js";
import { Clouds } from "./render/clouds.js";
import { GraphicsBudgetController } from "./render/graphicsBudgetController.js";
import { Lens } from "./render/mediumPipeline.js";
import { LEVELS } from "./render/qualityPresets.js";
import { release } from "./render/release.js";
import { SmoothEdges } from "./render/smoothEdges.js";

import { makeChoices } from "./ui/choices.js";
import { UI } from "./ui/hud.js";
import { RIVER, Stage, atTheRiver } from "./ui/stage.js";
import { folkIds } from "./people/bodies.js";
import { polish } from "./vehicles/carBodies.js";
import { fonts } from "./world/bazaar.js";
import { Scene3D } from "./world/scene.js";
import { Weather } from "./world/weather.js";
import { clamp, hyp } from "./world/world.js";

import * as THREE from "three";

const $ = (i) => document.getElementById(i),
  KEY = "narayanghat-save-v1",
  here = device(),
  { touch } = here,
  sharp = new FrameBudget(),
  STEP = 1 / 60; // the game always moves in steps of this length, whatever the screen does
let g,
  view,
  graphics,
  ui,
  ms,
  R,
  inp,
  state = "load",
  last = 0,
  dpr,
  dprMax = 1,
  due = 0,
  fn = 0,
  level = "",
  acc = 0,
  stale = true,
  lost = false,
  debug = null;
const die = (e) => {
  console.error(e);
  $("lt").textContent =
    "Could not start: " +
    (lost
      ? "the graphics chip stopped. Load the page again."
      : e.message || "a file did not arrive. Check your connection and load the page again.");
};
function store(d) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {}
}
const SHAPE = {
  x: "n",
  z: "n",
  money: "n",
  time: "n",
  eco: "n",
  bought: "n",
  done: "a",
  found: "a",
  friends: "a",
  garage: "o",
  wardrobe: "o",
  phone: "o",
};
function read() {
  let d;
  try {
    d = JSON.parse(localStorage.getItem(KEY));
  } catch {}
  if (!d || typeof d !== "object" || Array.isArray(d)) return {};
  for (const k in SHAPE) {
    const v = d[k],
      t = SHAPE[k];
    if (
      v !== undefined &&
      (t === "n" ? !Number.isFinite(v) : t === "a" ? !Array.isArray(v) : !v || typeof v !== "object")
    )
      delete d[k];
  }
  return d;
} // a damaged save loses only its damaged part
const gfx = (v) => {
  try {
    if (v !== undefined) localStorage.setItem(KEY + "-gfx", v);
    return localStorage.getItem(KEY + "-gfx") || "";
  } catch {
    return "";
  }
};
const cfg = (k, v) => {
  try {
    if (v !== undefined) localStorage.setItem(KEY + "-" + k, v);
    return localStorage.getItem(KEY + "-" + k) || "";
  } catch {
    return "";
  }
};
const snap = () =>
  g
    ? {
        x: g.p.x,
        z: g.p.z,
        money: g.p.money,
        time: g.time,
        done: [...ms.done],
        best: ms.best,
        today: g.today.saved(),
        found: [...ms.found],
        garage: g.home?.saved(),
        wardrobe: g.places.saved(),
        phone: g.phone.saved(),
        friends: [...g.talk.friends],
        eco: 2,
        bought: g.places.bought || 0,
        playing: state === "play",
      }
    : {};
let battery = false;
let cool = null;
const cap = () => {
  const c = cfg("fps"),
    r =
      state === "title"
        ? 30
        : (state === "play" &&
            cool?.rest(
              performance.now(),
              !(g.p.sp > 0.1) && !(Math.abs(g.p.veh?.v) > 0.3) && !g.talk.o && !g.places.meal && !g.p.pose,
            )) ||
          0;
  return r ? Math.min(r, +c || 99) : c === "max" ? 0 : +c || graphics.fps || (level === "eco" ? 30 : cool?.fps) || 30;
};
try {
  navigator
    .getBattery?.()
    .then((b) => {
      const f = () => {
        const was = battery;
        battery = !b.charging;
        if (battery && !was && state === "play" && !cfg("fps"))
          ui?.toast("On battery: 30 frames a second to stay cool. Change it in the settings.");
      };
      f();
      b.addEventListener("chargingchange", f);
    })
    .catch(() => {});
} catch {} // some browsers and embedded pages do not allow this
async function boot(hot) {
  if (cfg("v") !== "11") {
    cfg("v", "11");
    if (gfx() === "high") gfx("");
    if (cfg("fps") !== "30") cfg("fps", "");
  }
  /* once: back to the cool settings; High can be chosen again */ const save = hot?.money !== undefined ? hot : read();
  graphics = new GraphicsBudgetController(gfx() || firstLevel(here), touch, here.deep);
  level = graphics.level;
  try {
    // a busy graphics chip can refuse the first time
    R = await retry(async () => {
      try {
        const made = new THREE.WebGLRenderer({
          canvas: $("c"),
          antialias: false, // the graphics setting decides: smoothEdges.js, mediumPipeline.js or highPipeline.js
          powerPreference: graphics.q.post ? "high-performance" : "default",
        });
        if (made.getContext().isContextLost()) throw Error("the graphics chip stopped");
        return made;
      } catch (error) {
        $("c").replaceWith($("c").cloneNode()); // a canvas never gets another connection to the chip
        throw error;
      }
    });
  } catch {
    // Safari loses the chip for good now and then, until it is started again
    return die(
      Error(
        "this browser does not let the game draw (WebGL 2). Close it completely and open it again. " +
          "If that does not help, turn on graphics acceleration in its settings, or try Chrome, Edge, Firefox or Safari.",
      ),
    );
  }
  // What was uploaded to the chip is gone when it stops, and the game keeps no second copy of it: it starts over. Where the chip
  // stops during the start, it does so only once
  const again = () => {
    // the newer getEntriesByType("navigation") is empty in Safari while the page loads
    const { type, TYPE_RELOAD } = performance.navigation;
    if (state !== "load" || type !== TYPE_RELOAD) location.reload();
  };
  $("c").addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
    setTimeout(again, 10_000); // a chip that does not come back: the start says what to do
    if (state === "load") return;
    store(snap());
    resume(state === "play" || state === "pause");
    audio.sleep(true);
    ui.toast("The graphics chip stopped. The game is saved and comes back in a moment.");
  });
  $("c").addEventListener("webglcontextrestored", again);
  R.debug.checkShaderErrors = !!navigator.webdriver;
  /* three questions to the graphics chip for every new shader, each of which waits for it: only the tests need the answers */ R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  R.toneMapping = THREE.CustomToneMapping;
  R.toneMappingExposure = 1.2;
  dpr = dprMax = Math.min(devicePixelRatio, graphics.q.dpr);
  R.shadowMap.autoUpdate = false;
  startPictures(R, graphics.q.tex);
  cool = new Cool(R, dprMax);
  if (!here.chip)
    document.querySelector(".sub").textContent =
      "This browser draws without your graphics chip, so the game will be slow. Turn on graphics acceleration in its settings and start it again.";
  const bar = new Loading((percent, text) => {
    $("bar").style.width = percent + "%";
    $("lt").textContent = `${text}, ${percent}%`;
  });
  const { w, assets, heard } = await load(bar);
  const there = hot?.playing && save.x !== undefined;
  {
    const h = w.W.home.o;
    await w.ensure(there ? save.x : h[0], there ? save.z : -h[1]);
  }
  bar.done("map");
  const clothes = preparePictures(
    folkIds().map((id) => `people/${id}`),
    R,
    (share) => bar.reach("clothes", share),
  ).then(() => bar.done("clothes"));
  await fonts();
  window.VIEW = view = new Scene3D(R, w, assets, graphics);
  await graphics.attach(view);
  await lenses();
  ui = new UI(w, assets.map);
  view.garage = save.garage;
  view.wardrobe = save.wardrobe;
  view.phone = save.phone;
  view.today = save.today;
  view.friends = save.friends;
  g = new Game(w, view, ui);
  ms = g.ms = new Missions(g, ui, save);
  ui.missionFail = () => ms.fail("You were taken out.");
  ui.save = () => store(snap());
  ui.closeMap = () => $("map").classList.contains("on") && pause("map");
  g.day = +(cfg("day") || 120);
  view.who = g.p;
  ui.stage = new Stage(g);
  g.weather = new Weather(g, cfg("sky"));
  if (save.money !== undefined) {
    g.p.money = save.eco === 2 ? save.money : Math.max(150000, save.money * 20);
    g.places.bought = save.bought || 0;
    if (hot?.playing && w.zone(save.x, save.z) === "chitwan") {
      g.time = save.time ?? 9.2;
      g.p.x = save.x;
      g.p.z = save.z;
      w.push(g.p, 0.4, w.height(save.x, save.z));
      g.p.y = w.surface(g.p.x, g.p.z);
    }
  }
  for (const _ of g.warm()) await new Promise((r) => setTimeout(r)); // shape the animals now, not when one walks into view
  ui.relock = () => {
    if (state === "play" && !touch) lock();
  };
  ui.openMap = () => pause("map");
  ui.onGarage = (on) => {
    state = on ? "garage" : "play";
    if (on) document.exitPointerLock?.();
    else if (!touch) lock();
  };
  const fit = () => (innerWidth !== wide || innerHeight !== tall) && size();
  addEventListener("resize", fit);
  window.visualViewport?.addEventListener("resize", fit);
  addEventListener("orientationchange", () => setTimeout(fit, 250)); // iPhones give the old size at first
  size();
  controls();
  addEventListener("pagehide", (e) => {
    if (e.persisted) return;
    graphics.dispose();
    view.dispose();
  });
  setInterval(() => state === "play" && store(snap()), 8000);
  window.claude?.hot?.snapshot?.(snap);
  const back = resume(),
    straight = hot?.playing || back; // on with the game, without the title
  if (!straight) ui.stage.open((river = atTheRiver(g)));
  await everything(bar, straight);
  await Promise.all([clothes, heard]);
  if (lost) throw Error("the graphics chip stopped");
  $("load").hidden = true;
  $("go").hidden = false;
  if (river) ui.stage.measure($("go"));
  {
    const who = (w) => {
      $("title")
        .querySelectorAll(".pick button")
        .forEach((b) => b.setAttribute("aria-pressed", b.dataset.who === w));
      if (g.p.who === w) return;
      g.places.be(w);
      river?.choose(w);
      store(snap());
    };
    for (const b of $("title").querySelectorAll(".pick button")) b.onclick = () => who(b.dataset.who);
    who(g.p.who);
    handle($("title"), (x) => river && who(river.nearest(x, view.cam)));
    const page = (h, from = "next") => {
      $("go").hidden = !!h;
      for (const k of ["how", "cred"]) $(k).hidden = h !== k;
      $("title").classList.toggle("h", !!h);
      $(h === "how" ? "play" : h ? "credx" : from).focus({ preventScroll: true });
      $("title").scrollTop = 0;
    };
    $("next").onclick = () => page("how");
    $("backb").onclick = () => page();
    $("setb").onclick = () => settings(true);
    $("credb").onclick = () => page("cred");
    $("credx").onclick = () => page(0, "credb");
    $("again").hidden = save.money === undefined;
    if (save.money !== undefined) {
      $("next").textContent = "How to play";
      $("next").classList.add("b");
    }
    $("again").onclick = play;
  }
  $(save.money !== undefined ? "again" : "next").focus();
  state = "title";
  Object.assign(window, { THREE_: THREE, G: g, MS: ms, UIX: ui, STEP: tick, GRAPHICS: setGraphics });
  document.addEventListener("visibilitychange", () => {
    audio.sleep(document.hidden || state !== "play");
    if (document.hidden) store(snap());
    else wake();
  });
  wake();
  if (straight) play();
}
/** Builds and draws all that is seen first: what is behind the title, and the street where the game starts. */
async function everything(bar, straight) {
  const { p } = g,
    spots = [
      [p, startView],
      [RIVER, titleView],
    ].slice(0, straight ? 1 : 2),
    build = async ([at, aim], i) => {
      view.keep = spots[1 - i]?.[0];
      view.rush = 1;
      // three times in a row nothing left to do: a picture that arrives can ask for more
      for (let calm = 0; calm < 3;) {
        aim();
        view.update(at.x, at.z, STEP);
        calm = view.busy || !idle() ? 0 : calm + 1;
        bar.reach("streets", (i + view.share) / spots.length);
        await (view.busy ? turn() : new Promise((r) => setTimeout(r, 20)));
      }
      view.rush = 0;
    };
  for (let i = 0; i < spots.length; i++) await build(spots[i], i);
  bar.done("streets");
  for (let i = 0; i < spots.length; i++) {
    await build(spots[i], i);
    await shaders(spots[i], 60_000);
    bar.reach("picture", (i + 0.6) / spots.length);
    draw(STEP); // the pictures and shapes go to the graphics chip now, not in the first second of the game
    await turn();
  }
  bar.done("picture");
}
/** Lets the browser do something else. Unlike a timer it is not slowed down when another tab is in front. */
const turn = () =>
  new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(0);
  });
function titleView(dt = STEP) {
  view.setTime(16.55);
  ui.stage.step(dt);
}
function startView() {
  view.setTime(g.time);
  g.p.mesh.position.set(g.p.x, g.p.y, g.p.z);
  g.camera(STEP);
}
function draw(raw, between = 1) {
  const C = cap();
  if (!(++fn & 1) || (C && C < 40) || !R.shadowMap.ready) {
    R.shadowMap.needsUpdate = true;
    R.shadowMap.ready = 1;
  }
  view.between(between);
  view.render(raw);
  view.back();
}
/** Remembers over a reload that you were in the middle of the game. Without an argument: were you? */
function resume(on) {
  try {
    const was = sessionStorage.getItem(KEY + "-resume") === "1";
    if (on) sessionStorage.setItem(KEY + "-resume", "1");
    else sessionStorage.removeItem(KEY + "-resume");
    return was;
  } catch {
    return false;
  }
}
/** What the graphics setting puts between the scene and the screen. */
async function lenses() {
  const { q, fx } = graphics;
  if (q.post) {
    const { Post } = await import("./render/highPipeline.js");
    size();
    view.post = graphics.own(new Post(R, view));
  } else if (q.lens) view.post = graphics.own(new Lens(R, view, q.lens));
  else if (q.msaa) view.post = graphics.own(new SmoothEdges(R, view, q.msaa));
  if (q.pbr) view.clouds = graphics.own(new Clouds(view));
  polish(fx.glass);
  size();
}
/** All shader programs at once, on the graphics driver's own threads. */
async function shaders([at, aim] = [g.p, startView], limit = 6000) {
  if (R.extensions.has("KHR_parallel_shader_compile"))
    try {
      view.gfx.sky.filter(); // its light is part of every program
      aim();
      view.update(at.x, at.z, STEP);
      R.setRenderTarget(view.post?.world.rt || null);
      await Promise.race([R.compileAsync(view.scene, view.cam), new Promise((r) => setTimeout(r, limit))]);
    } catch (e) {
      console.warn(e);
    }
  R.setRenderTarget(null);
}
/** Another graphics setting while the game goes on: everything of the old one is given back, then the scenery is built with the new numbers. */
let changing = Promise.resolve();
function setGraphics(wanted) {
  changing = changing.then(async () => {
    const next = wanted in LEVELS ? wanted : firstLevel(here);
    if (next === level) return;
    busy = true;
    ui.fade(true);
    await new Promise((r) => setTimeout(r, 60)); // let the dark screen appear first
    try {
      graphics.dispose();
      view.dispose();
      release(actorSurfaces());
      graphics.setLevel(next);
      level = graphics.level;
      view.build();
      await graphics.attach(view);
      await fitPictures(graphics.q.tex);
      dpr = dprMax = Math.min(devicePixelRatio, graphics.q.dpr);
      sharp.scale = cool.scale = 1;
      sharp.reset();
      await lenses();
      view.setTime(g.time);
      g.places.redress();
      await street();
      await shaders();
    } finally {
      busy = false;
      stale = true;
      last = performance.now();
      ui.fade(false);
      if (level !== next) ui.toast("This graphics chip can only draw Low.");
    }
  });
  return changing;
}
/** Builds what is around the player at once: the roads, and as many houses as there is time for. */
async function street() {
  const { p } = g,
    start = performance.now();
  view.rush = 1;
  for (let spent = 0; spent < 15_000; spent = performance.now() - start) {
    view.update(p.x, p.z, STEP);
    if (view.settled(p.x, p.z, spent < 2500 ? 130 : 1)) break;
    await turn();
  }
  view.rush = 0;
}
/** The surfaces of everybody who stays. Their shaders were made for the old setting. */
function actorSurfaces() {
  const found = new Set();
  for (const root of [view.actors, g.places.scene])
    root.traverse((o) => {
      for (const m of [o.material].flat()) if (m) found.add(m);
    });
  return found;
}
let wide, tall;
const SIZE = new THREE.Vector2();
function size() {
  wide = innerWidth;
  tall = innerHeight;
  stale = true;
  const L = view.post?.keep;
  if (L) view.post.scale = Math.min(1, dpr / dprMax);
  R.setPixelRatio(L ? dprMax : dpr);
  R.setSize(wide, tall, false);
  view.resize(wide, tall);
  ui?.stage?.measure();
  if (view.post) {
    R.getDrawingBufferSize(SIZE);
    view.post.size(SIZE.x, SIZE.y);
  }
}
function play() {
  audio.init();
  view.keep = null;
  if (river) ui.stage.close();
  river = null;
  $("title").classList.add("off");
  $("hud").classList.add("on");
  document.body.classList.toggle("touch", touch);
  state = "play";
  document.activeElement?.blur();
  if (!touch) lock();
  if (!play.once) {
    play.once = 1;
    ui.toast(
      touch
        ? "Left side to move, right side to look. Orange rings are jobs."
        : "E does things, C talks to people, P is your phone with your tasks, M is the map. Orange rings are jobs.",
    );
  }
}
async function lock() {
  const c = $("c");
  try {
    await c.requestPointerLock?.({ unadjustedMovement: true }); // the hand itself, without the pointer speed-up of the system
  } catch (e) {
    if (e?.name === "NotSupportedError") c.requestPointerLock()?.catch?.(() => {});
  }
}
function tick(dt) {
  if (!w_ok(dt)) return;
  g.step(dt);
  ms.update(dt);
  view.setTime(g.time);
  g.camera(dt);
  view.update(g.p.x, g.p.z, dt);
  audio.ear(view.cam);
  ui.frame(g, ms, dt);
}
let held = 0,
  wait = 0,
  dark = 0,
  atX,
  atZ;
function w_ok(dt) {
  // never walk on ground that has not arrived; after a taxi ride or a night in hospital the screen stays dark until the street is built
  const p = g.p,
    w = g.w;
  w.stream(p.x, p.z);
  if (!w.ready(p.x, p.z)) {
    held += dt;
    if (held > 0.25 || hyp(p.x - (atX ?? p.x), p.z - (atZ ?? p.z)) > 150) {
      ui.fade(true);
      dark = 1;
    }
    w.pump(30);
    return false;
  }
  if (g.places.room) return true;
  if (dark || held > 0.6 || atX === undefined || hyp(p.x - atX, p.z - atZ) > 150) {
    wait = atX === undefined && !dark ? 0 : 2.5;
    held = dark = 0;
    if (wait) {
      ui.fade(true);
      p.y = Math.max(p.y, w.surface(p.x, p.z, p.y + 1));
    }
  }
  atX = p.x;
  atZ = p.z;
  if (wait > 0 || view.rush) {
    wait -= Math.max(dt, 0.02);
    view.rush = 1;
    g.ty = undefined;
    g.cs = null;
    if (!p.veh) p.mesh.position.set(p.x, p.y, p.z); // in a vehicle the seat keeps its place
    g.camera(dt);
    view.update(p.x, p.z, dt);
    if (!view.settled(p.x, p.z, wait > 0 ? 130 : 1)) return false; // on a slow computer some houses come later, but never the road
    wait = view.rush = 0;
    ui.fade(false);
  }
  held = 0;
  return true;
}
function advance(raw) {
  // the game moves in even steps; what is left of the time waits for the next picture
  if (!w_ok(raw)) return void (acc = view.nMoved = 0);
  acc = Math.min(acc + raw, 0.1);
  for (let n = 0; n < 4 && acc >= STEP; n++) {
    acc -= STEP;
    view.nMoved = 0;
    view.track(view.cam);
    view.track(g.p.mesh);
    view.track(g.head);
    view.track(g.head.target);
    for (const v of g.vehicles) view.track(v.m);
    for (const o of g.peds) view.track(o.m);
    for (const o of g.cops) view.track(o.m);
    for (const a of g.animals) view.track(a.m);
    g.step(STEP);
    ms.update(STEP);
    g.camera(STEP);
  }
  view.setTime(g.time);
  view.update(g.p.x, g.p.z, raw);
  audio.ear(view.cam);
  ui.frame(g, ms, raw);
}
let river = null, // the picture of the start screen
  asked = false,
  busy = false; // the graphics setting is changing
/** Asks for the next picture, unless nobody can see it: a hidden page costs nothing. */
function wake() {
  if (asked || document.hidden || lost) return;
  asked = true;
  requestAnimationFrame(loop);
}
function loop(t) {
  asked = false;
  wake();
  if (document.hidden || lost || busy) return void (last = t);
  if (t - last > 1000) {
    // the page was hidden
    last = t;
    acc = 0;
    sharp.reset();
  }
  cool.tick(t);
  if (!battery && level !== "eco") cool.i = 0; // plugged in, it stays at the full rate and only gets less sharp
  const C = cap();
  if (C) {
    if (t < due - 1.5) return;
    due = Math.max(t, due + 1000 / C);
    if (due - t > 1000 / C) due = t + 1000 / C;
  }
  const raw = clamp((t - last) / 1000, 0, 0.25);
  last = t;
  const c0 = performance.now();
  inp.frame(raw);
  if (state === "play") advance(raw);
  else if (state === "title") {
    titleView(Math.min(raw, 0.05));
    view.update(RIVER.x, RIVER.z, raw);
  } else if (state === "garage" && ui.stage.shot) {
    view.nMoved = 0;
    ui.stage.step(Math.min(raw, 0.05));
    view.update(g.p.x, g.p.z, raw);
  } else if (!stale) return; // a menu is open: the last picture stays
  stale = false;
  cool.begin();
  if (debug) R.info.reset();
  draw(Math.max(raw, 0.001), state === "play" ? Math.min(acc / STEP, 1) : 1);
  cool.end(performance.now() - c0);
  if (debug) report(raw);
  if (state === "play" && g.phone.on && g.phone.app === "camera") g.phone.view?.();
  if (state === "play" && !view.busy) {
    const cooler = cool.judge(raw, battery),
      step = document.hasFocus() ? sharp.push(raw * 1000, Math.max(graphics.frame, C ? 1000 / C : 0)) : 0;
    if (step === -2) lighter();
    if (cooler || step) {
      dpr = dprMax * Math.min(cool.scale, sharp.scale);
      size();
    }
  }
}
/** Still too slow at the lowest resolution: one thing goes at a time. */
function lighter() {
  const { q, fx } = graphics;
  if (q.post && view.post) {
    graphics.drop(view.post);
    view.post = null;
    graphics.noMirror();
    ui.toast("Effects off to keep it smooth. Choose another graphics setting in the menu.");
  } else if (fx.planar) graphics.noMirror();
  else if (q.near > 130) {
    q.near -= 40;
    q.cars = Math.max(10, q.cars - 5);
  }
}
/** The settings on the start screen: the same page as in the pause menu. */
function settings(on) {
  $("pausep").classList.toggle("on", on);
  $("pausep").classList.toggle("start", on);
  $("pt").textContent = on ? "Settings" : "Paused";
  $("resume").textContent = on ? "Done" : "Back to the street";
  (on ? $("resume") : $("setb")).focus();
}
/** Drags on an empty part of a screen turn what stands behind it. `tap(x)`: a press without a drag. */
function handle(screen, tap) {
  let x = null,
    far = 0;
  screen.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button,a,input,summary,p,.sheet")) return;
    x = e.clientX;
    far = 0;
  });
  addEventListener("pointermove", (e) => {
    if (x === null) return;
    far += Math.abs(e.clientX - x);
    ui.stage.drag(e.clientX - x);
    x = e.clientX;
  });
  for (const n of ["pointerup", "pointercancel"])
    addEventListener(n, (e) => {
      if (x !== null && far < 6 && n === "pointerup") tap?.(e.clientX);
      x = null;
    });
}
function pause(m) {
  if (m === "pause") {
    if (state === "title") return void ($("pausep").classList.contains("on") && settings(false));
    const o = state !== "pause";
    if (o && state !== "play") return;
    state = o ? "pause" : "play";
    $("pausep").classList.toggle("on", o);
    $("load_").textContent = o ? cool.text : "";
    inp.pausedAt = performance.now();
    audio.sleep(o);
    if (o) {
      document.exitPointerLock?.();
      $("resume").focus();
    } else {
      document.activeElement?.blur();
      if (!touch) lock();
    }
    return;
  }
  if (m === "map") {
    const o = ui.toggleMap(g, ms);
    state = o ? "map" : "play";
    audio.sleep(o);
    if (!o && !touch) lock();
  }
}
// F3 or ?debug=1: what the game is doing right now
function toggleDebug() {
  R.info.autoReset = !!debug;
  $("debugc").checked = !debug;
  if (debug) {
    debug.el.remove();
    debug = null;
    return;
  }
  const el = document.createElement("pre");
  el.id = "debug";
  el.style.cssText =
    "position:fixed;left:8px;top:8px;z-index:99;margin:0;padding:6px 9px;background:#000a;color:#bfe;font:12px/1.35 monospace;pointer-events:none";
  document.body.append(el);
  debug = { el, n: 0, t: 0 };
}
function report(raw) {
  debug.n++;
  if ((debug.t += raw) < 0.5) return;
  const { calls, triangles } = R.info.render,
    { geometries, textures } = R.info.memory,
    p = g.p;
  debug.el.textContent = [
    `${Math.round(debug.n / debug.t)} fps  ${((debug.t / debug.n) * 1000).toFixed(1)} ms  budget ${graphics.frame} ms`,
    `${graphics.preset} (${level})  DPR ${(R.getPixelRatio() * (view.post?.keep ? view.post.scale : 1)).toFixed(2)} of ${dprMax.toFixed(2)}`,
    `${calls} draw calls  ${Math.round(triangles / 1000)}K triangles`,
    `memory: ${geometries} geometries  ${textures} textures  ${R.info.programs.length} programs`,
    `${g.vehicles.length} vehicles  ${g.peds.length} people  ${g.cops.length} police  ${g.animals.length} animals`,
    `${state}  ${p.mode}${p.veh ? ` ${p.veh.k} ${(p.veh.v * 3.6).toFixed(0)} km/h` : ""}  ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}  ${g.time.toFixed(2)} h`,
  ].join("\n");
  debug.n = debug.t = 0;
}
function controls() {
  inp = new Input({ g, ui, touch, cfg, lock, state: () => state, pause });
  $("play").onclick = play;
  handle($("garage"));
  {
    const m = cfg("music") !== "" ? +cfg("music") : 25,
      s = +(cfg("sound") || 100),
      set = () => audio.volume(+$("vm").value / 100, +$("vs").value / 100);
    $("vm").value = m;
    $("vs").value = s;
    set();
    for (const [i, k] of [
      ["vm", "music"],
      ["vs", "sound"],
    ])
      $(i).oninput = (e) => {
        cfg(k, e.target.value);
        set();
      };
    $("own").onchange = (e) => {
      const n = audio.mine(e.target.files);
      if (n) ui.toast(`${n} of your songs are on the radio now. Get in a vehicle and press R to change station.`);
    };
  }
  $("gfx").value = gfx();
  $("gfx").onchange = (e) => {
    gfx(e.target.value);
    store(snap());
    setGraphics(e.target.value);
  };
  $("fps").value = cfg("fps");
  $("fps").onchange = (e) => cfg("fps", e.target.value);
  $("day").value = cfg("day") || "120";
  $("day").onchange = (e) => {
    cfg("day", e.target.value);
    g.day = +e.target.value;
  };
  $("gclose").onclick = () => ui.closeGarage();
  $("closemap").onclick = () => pause("map");
  $("mini").onclick = () => pause("map");
  $("sens").value = cfg("sens") || 100;
  $("sens").oninput = (e) => {
    cfg("sens", e.target.value);
    inp.sens = e.target.value / 100;
  };
  $("inv").checked = cfg("inv") === "1";
  $("inv").onchange = (e) => {
    cfg("inv", e.target.checked ? "1" : "0");
    inp.inv = e.target.checked ? -1 : 1;
  };
  $("sky").value = cfg("sky") || "auto";
  $("sky").onchange = (e) => {
    cfg("sky", e.target.value);
    g.weather.set(e.target.value);
  };
  $("resume").onclick = () => pause("pause");
  $("leave").onclick = () => {
    store(snap());
    resume(false);
    location.reload(); // the start screen, with everything saved
  };
  // switches that are on or off, kept under their own keys
  const flag = (id, normal, set) => {
    const box = $(id),
      kept = cfg(id),
      on = kept === "" ? normal : kept === "1";
    set(on);
    if (!box) return;
    box.checked = on;
    box.onchange = () => {
      cfg(id, box.checked ? "1" : "0");
      set(box.checked);
    };
  };
  flag("blood", true, (on) => (g.blood = on));
  flag("dof", true, (on) => (graphics.dofOn = on));
  flag("shake", true, (on) => (g.camShake = on));
  flag("rmotion", matchMedia("(prefers-reduced-motion: reduce)").matches, (on) => {
    g.reducedMotion = view.reducedMotion = on;
  });
  addEventListener("keydown", (e) => {
    if (e.code !== "F3") return;
    e.preventDefault();
    toggleDebug();
  });
  $("debugc").onchange = toggleDebug;
  if (new URLSearchParams(location.search).get("debug") === "1") toggleDebug();
  makeChoices($("pausep"));
  $("pmap").onclick = () => {
    pause("pause");
    pause("map");
  };
}
const H = window.claude?.hot;
const start = (d) => boot(d).catch(die);
if (H?.ready) H.ready(start);
else start(H?.data ?? {});

keepOffline();
