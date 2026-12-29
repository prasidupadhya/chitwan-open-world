import "./styles/index.css";
// These two change how three.js builds every material, so they must run before any other file makes one.
import "./render/fog.js";
import "./world/streetLamps.js";
import { audio } from "./audio/audio.js";
import { FILE } from "./engine/assets.js";
import { Input } from "./engine/input.js";
import { load } from "./engine/loadWorld.js";
import { keepOffline } from "./engine/offline.js";
import { Cool } from "./engine/powerSaver.js";
import { Game } from "./gameplay/game.js";
import { Missions } from "./gameplay/missions.js";
import { Clouds, shadeAll } from "./render/clouds.js";
import { finer } from "./render/filmLook.js";
import { Lens } from "./render/mediumPipeline.js";

import { UI } from "./ui/hud.js";
import { polish } from "./vehicles/carBodies.js";
import { fonts } from "./world/bazaar.js";
import { Scene3D } from "./world/scene.js";
import { Weather } from "./world/weather.js";
import { clamp, hyp } from "./world/world.js";

import * as THREE from "three";

const $ = (i) => document.getElementById(i),
  KEY = "narayanghat-save-v1",
  touch = matchMedia("(pointer:coarse)").matches || (navigator.maxTouchPoints > 0 && innerWidth < 1100),
  STEP = 1 / 60; // the game always moves in steps of this length, whatever the screen does
let g,
  view,
  ui,
  ms,
  R,
  inp,
  state = "load",
  last = 0,
  slow = 0,
  frames = 0,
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
  $("lt").textContent = "Could not start: " + (e.message || e);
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
// Pick settings that keep an ordinary laptop cool: Medium. Phones and very weak graphics chips get Eco, tablets and old ones Low.
function guess() {
  try {
    const g = document.createElement("canvas").getContext("webgl2"),
      e = g.getExtension("WEBGL_debug_renderer_info"),
      n = g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER);
    g.getExtension("WEBGL_lose_context")?.loseContext();
    if (/swiftshader|llvmpipe|basic render|mali-[gt]?[4-6]\d|adreno \(tm\) [3-6]|powervr/i.test(n)) return "eco";
    if (touch) return Math.min(screen.width, screen.height) < 600 ? "eco" : "low";
    return /mali|adreno|HD Graphics [2-6]\d{2,3}\b/i.test(n) ? "low" : "medium";
  } /* High is there to be chosen: it makes any laptop hot */ catch {
    return touch ? "eco" : "medium";
  }
}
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
  return r ? Math.min(r, +c || 99) : c === "max" ? 0 : +c || (level === "eco" ? 30 : cool?.fps) || 30;
};
try {
  navigator
    .getBattery?.()
    .then((b) => {
      const f = () => {
        const was = battery;
        battery = !b.charging;
        if (battery && !was && state === "play" && !cfg("fps"))
          ui?.toast("On battery: 30 frames a second to stay cool. Change it on the start screen.");
      };
      f();
      b.addEventListener("chargingchange", f);
    })
    .catch(() => {});
} catch {} // some browsers and embedded pages do not allow this
// shR: metres of shadow around you. bare: only people, vehicles, trees and houses throw shadows. trim: window sills and balconies, roads: road surfaces, carFar: full car bodies, all up to so many metres. thin: coarser far ground, and landmarks without parts smaller than so many metres
const QUALITY = {
  eco: {
    dpr: 1,
    shadow: 1024,
    shR: 25,
    bare: 1,
    near: 40,
    trim: 0,
    roads: 165,
    carFar: 10,
    thin: 0.25,
    leaf: 0.45,
    grass: 900,
    trees: 110,
    treeR: 38,
    treeF: 220,
    far: 1450,
    cars: 8,
    peds: 8,
    sat: 512,
    mat: 256,
    cell: 160,
    paint: 512,
  },
  low: {
    dpr: 1,
    shadow: 1024,
    shR: 38,
    near: 94,
    trim: 16,
    roads: 330,
    carFar: 20,
    thin: 0.22,
    leaf: 0.55,
    grass: 2800,
    trees: 210,
    treeR: 56,
    treeF: 300,
    far: 2600,
    cars: 12,
    peds: 12,
    sat: 768,
    mat: 512,
    cell: 192,
    paint: 512,
  },
  medium: {
    pbr: 1,
    dpr: 1.25,
    shadow: 2048,
    shR: 58,
    near: 148,
    trim: 40,
    roads: 780,
    carFar: 32,
    thin: 0.12,
    leaf: 0.78,
    grass: 8000,
    trees: 450,
    treeR: 80,
    treeF: 370,
    far: 4400,
    cars: 18,
    peds: 20,
    sat: 768,
    mat: 512,
    cell: 224,
    paint: 768,
  },
  high: {
    pbr: 1,
    post: 1,
    dpr: 1.5,
    shadow: 2048,
    shR: 68,
    near: 210,
    trim: 120,
    roads: 1400,
    carFar: 44,
    leaf: 1,
    grass: 13000,
    trees: 680,
    treeR: 96,
    treeF: 440,
    far: 6400,
    cars: 24,
    peds: 26,
    sat: 1024,
    mat: 512,
    cell: 256,
    paint: 1024,
  },
  ultra: {
    pbr: 1,
    post: 1,
    dpr: 2,
    shadow: 3072,
    shR: 95,
    near: 290,
    trim: 260,
    roads: 3000,
    carFar: 60,
    leaf: 1,
    grass: 24000,
    trees: 1000,
    treeR: 120,
    treeF: 520,
    far: 9000,
    cars: 30,
    peds: 32,
    sat: 1024,
    mat: 512,
    cell: 256,
    paint: 1024,
  },
};
async function boot(hot) {
  if (cfg("v") !== "11") {
    cfg("v", "11");
    if (gfx() === "high") gfx("");
    if (cfg("fps") !== "30") cfg("fps", "");
  }
  /* once: back to the cool settings; High can be chosen again */ const save = hot?.money !== undefined ? hot : read();
  level = gfx() || guess();
  if (!(level in QUALITY)) level = "medium";
  const Q = QUALITY[level];
  try {
    R = new THREE.WebGLRenderer({
      canvas: $("c"),
      antialias: level === "low" && !touch,
      powerPreference: Q.post ? "high-performance" : "default",
    });
  } catch {
    return die(
      Error("this browser has no WebGL 2. Try Chrome, Edge, Firefox or Safari with graphics acceleration on."),
    );
  }
  if (level === "medium") finer(0.68);
  if (Q.pbr) shadeAll();
  R.debug.checkShaderErrors = !!navigator.webdriver;
  /* three questions to the graphics chip for every new shader, each of which waits for it: only the tests need the answers */ R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  R.toneMapping = THREE.CustomToneMapping;
  R.toneMappingExposure = 1.2;
  dprMax = Math.min(devicePixelRatio, Q.dpr);
  dpr = dprMax;
  R.shadowMap.autoUpdate = false;
  cool = new Cool(R, dprMax);
  const { w, assets, rest } = await load((f) => {
    $("bar").style.width = f * 100 + "%";
    $("lt").textContent = f < 1 ? `Loading the real map, ${Math.round(f * 100)}%` : "Building the houses";
  });
  const there = hot?.playing && save.x !== undefined;
  {
    const h = w.W.home.o;
    await w.ensure(there ? save.x : h[0], there ? save.z : -h[1]);
    $("bar").style.width = "97%";
  }
  await new Promise((r) => setTimeout(r, 30));
  await fonts();
  view = new Scene3D(R, w, assets, Q);
  if (Q.post) {
    const { Post } = await import("./render/highPipeline.js");
    size();
    view.post = new Post(R, view);
  } else if (level === "medium") {
    size();
    view.post = new Lens(R, view);
    size();
  }
  if (Q.pbr) view.clouds = new Clouds(view);
  polish();
  ui = new UI(w, assets.map);
  view.garage = save.garage;
  view.wardrobe = save.wardrobe;
  view.phone = save.phone;
  view.friends = save.friends;
  g = new Game(w, view, ui);
  ms = g.ms = new Missions(g, ui, save);
  ui.missionFail = () => ms.fail("You were taken out.");
  ui.save = () => store(snap());
  ui.closeMap = () => $("map").classList.contains("on") && pause("map");
  g.day = +(cfg("day") || 120);
  view.who = g.p;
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
  $("c").addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
    store(snap());
    audio.sleep(true);
    ui.toast("The graphics chip stopped. The game is saved and comes back in a moment.");
  });
  $("c").addEventListener("webglcontextrestored", () => location.reload()); // what was uploaded is gone, and the game keeps no second copy of it
  setInterval(() => state === "play" && store(snap()), 8000);
  window.claude?.hot?.snapshot?.(snap);
  if (R.extensions.has("KHR_parallel_shader_compile"))
    try {
      view.setTime(g.time);
      g.camera(0.016);
      view.update(g.p.x, g.p.z, 0.016);
      R.setRenderTarget(view.post?.world.rt || null);
      await Promise.race([R.compileAsync(view.scene, view.cam), new Promise((r) => setTimeout(r, 6000))]);
    } catch (e) {
      console.warn(e);
    }
  R.setRenderTarget(null);
  /* all shader programs at once, on the graphics driver's own threads */ $("load").hidden = true;
  $("go").hidden = false;
  rest();
  {
    const who = (w) => {
      $("title")
        .querySelectorAll(".pick button")
        .forEach((b) => b.setAttribute("aria-pressed", b.dataset.who === w));
      if (g.p.who !== w) g.places.be(w);
    };
    for (const b of $("title").querySelectorAll(".pick button")) {
      b.style.backgroundImage = `url(${FILE(`phone/p_${b.dataset.who}.jpg`)})`;
      b.onclick = () => {
        who(b.dataset.who);
        store(snap());
      };
    }
    who(g.p.who);
    const page = (h, from = "next") => {
      $("go").hidden = !!h;
      for (const k of ["how", "cred"]) $(k).hidden = h !== k;
      $("title").classList.toggle("h", !!h);
      $(h === "how" ? "play" : h ? "credx" : from).focus({ preventScroll: true });
      $("title").scrollTop = 0;
    };
    $("next").onclick = () => page("how");
    $("backb").onclick = () => page();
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
  Object.assign(window, { THREE_: THREE, G: g, MS: ms, VIEW: view, UIX: ui, STEP: tick });
  document.addEventListener("visibilitychange", () => {
    last = performance.now();
    acc = 0;
    audio.sleep(document.hidden || state !== "play");
    if (document.hidden) store(snap());
  });
  requestAnimationFrame(loop);
  if (hot?.playing) play();
}
let wide, tall;
function size() {
  wide = innerWidth;
  tall = innerHeight;
  stale = true;
  const L = view.post?.keep;
  if (L) view.post.scale = Math.min(1, dpr / dprMax);
  R.setPixelRatio(L ? dprMax : dpr);
  R.setSize(wide, tall, false);
  view.resize(wide, tall);
  if (view.post) {
    const s = R.getDrawingBufferSize(new THREE.Vector2());
    view.post.size(s.x, s.y);
  }
}
function play() {
  audio.init();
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
        : "E does things, C talks to people, P is your phone, M is the map. Orange rings are jobs.",
    );
  }
}
function lock() {
  try {
    const r = $("c").requestPointerLock?.();
    r?.catch?.(() => {});
  } catch {}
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
    held = dark = 0;
    wait = atX === undefined ? 0 : 2.5;
    if (wait) {
      ui.fade(true);
      p.y = Math.max(p.y, w.surface(p.x, p.z, p.y + 1));
    }
  }
  atX = p.x;
  atZ = p.z;
  if (wait > 0) {
    wait -= Math.max(dt, 0.02);
    view.rush = 1;
    g.ty = undefined;
    g.cs = null;
    p.mesh.position.set(p.x, p.y, p.z);
    g.camera(dt);
    view.update(p.x, p.z, dt);
    if (!view.settled() && wait > 0) return false;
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
let fly = 0;
function loop(t) {
  requestAnimationFrame(loop);
  if (document.hidden || lost) return void (last = t);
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
    fly += Math.min(raw, 0.05) * 0.035;
    const x = -470 + Math.sin(fly + 2.2) * 330,
      z = -1010 + Math.cos(fly + 2.2) * 330;
    view.setTime(16.1);
    const gy = g.w.ground(-470, -1000);
    view.cam.position.set(x, gy + 62, z);
    view.cam.lookAt(-560, gy + 6, -1090);
    view.update(-470, -1000, raw);
  } else if (!stale) return; // a menu is open: the last picture stays
  stale = false;
  if (!(++fn & 1) || (C && C < 40) || !R.shadowMap.ready) {
    R.shadowMap.needsUpdate = true;
    R.shadowMap.ready = 1;
  }
  cool.begin();
  if (debug) R.info.reset();
  view.between(state === "play" ? Math.min(acc / STEP, 1) : 1);
  view.render(Math.max(raw, 0.001));
  view.back();
  cool.end(performance.now() - c0);
  if (debug) report(raw);
  if (state === "play" && !view.busy && cool.judge(raw, battery)) {
    dpr = dprMax * cool.scale;
    size();
  }
  if (state === "play" && g.phone.on && g.phone.app === "camera") g.phone.view?.();
  if (state === "play" && !view.busy && document.hasFocus()) {
    frames++;
    slow += raw;
    if (frames >= 90) {
      const f = frames / slow;
      frames = slow = 0;
      if (f < Math.min(27, (C || 60) * 0.8) && view.post && !view.post.keep) {
        if (dpr > 1) dpr = 1;
        else {
          view.post.dispose();
          view.post = null;
          ui.toast("Effects off to keep it smooth. Change graphics on the start screen.");
        }
        size();
      } else if (f < Math.min(40, (C || 60) * 0.8) && dpr > 0.6) {
        dpr = Math.max(0.6, dpr * 0.82);
        size();
      } else if (f < Math.min(30, (C || 60) * 0.8) && view.q.near > 130) {
        view.q.near -= 40;
        view.q.cars = Math.max(10, view.q.cars - 5);
      } else if (f > (C || 60) * 0.95 && dpr < dprMax * cool.scale) {
        dpr = Math.min(dpr * 1.1, dprMax * cool.scale);
        size();
      }
    }
  }
}
function pause(m) {
  if (m === "pause") {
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
    p = g.p;
  debug.el.textContent = [
    `${Math.round(debug.n / debug.t)} fps  ${((debug.t / debug.n) * 1000).toFixed(1)} ms  ${level}  x${R.getPixelRatio().toFixed(2)}`,
    `${calls} draw calls  ${Math.round(triangles / 1000)}K triangles`,
    `${g.vehicles.length} vehicles  ${g.peds.length} people  ${g.cops.length} police  ${g.animals.length} animals`,
    `${state}  ${p.mode}${p.veh ? ` ${p.veh.k} ${(p.veh.v * 3.6).toFixed(0)} km/h` : ""}  ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}  ${g.time.toFixed(2)} h`,
  ].join("\n");
  debug.n = debug.t = 0;
}
function controls() {
  inp = new Input({ g, ui, touch, cfg, lock, state: () => state, pause });
  $("play").onclick = play;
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
    location.reload();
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
  flag("shake", true, (on) => (g.camShake = on));
  flag("rmotion", matchMedia("(prefers-reduced-motion: reduce)").matches, (on) => {
    g.reducedMotion = view.reducedMotion = on;
  });
  addEventListener("keydown", (e) => {
    if (e.code !== "F3") return;
    e.preventDefault();
    toggleDebug();
  });
  if (new URLSearchParams(location.search).get("debug") === "1") toggleDebug();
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
