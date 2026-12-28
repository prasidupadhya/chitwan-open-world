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
import { fonts } from "./world/bazaar.js";
import { Scene3D } from "./world/scene.js";
import { Weather } from "./world/weather.js";
import { clamp, hyp } from "./world/world.js";

import * as THREE from "three";

const $ = (i) => document.getElementById(i),
  KEY = "narayanghat-save-v1",
  touch = matchMedia("(pointer:coarse)").matches;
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
  fn = 0;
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
// Pick settings that keep an ordinary laptop cool: built-in graphics get Medium, real graphics cards High.
function guess() {
  try {
    const g = document.createElement("canvas").getContext("webgl2"),
      e = g.getExtension("WEBGL_debug_renderer_info"),
      n = g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER);
    g.getExtension("WEBGL_lose_context")?.loseContext();
    return /swiftshader|llvmpipe|basic render|mali|adreno|powervr|HD Graphics [2-6]\d{2,3}\b/i.test(n)
      ? "low"
      : "medium";
  } /* High is there to be chosen: it makes any laptop hot */ catch {
    return "medium";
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
  return r ? Math.min(r, +c || 99) : c === "max" ? 0 : +c || cool?.fps || 30;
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
async function boot(hot) {
  if (cfg("v") !== "11") {
    cfg("v", "11");
    if (gfx() === "high") gfx("");
    if (cfg("fps") !== "30") cfg("fps", "");
  }
  /* once: back to the cool settings; High can be chosen again */ const save = hot?.money !== undefined ? hot : read(),
    level = gfx() || (touch ? "low" : guess());
  const Q = {
    low: {
      shadow: 1024,
      near: 150,
      leaf: 0.6,
      grass: 3600,
      trees: 260,
      treeR: 62,
      treeF: 300,
      far: 2600,
      cars: 12,
      peds: 12,
      sat: 512,
      mat: 256,
      cell: 160,
      paint: 512,
    },
    medium: {
      pbr: 1,
      shadow: 2048,
      near: 210,
      leaf: 0.8,
      grass: 10000,
      trees: 520,
      treeR: 84,
      treeF: 380,
      far: 4800,
      cars: 20,
      peds: 22,
      sat: 768,
      mat: 512,
      cell: 224,
      paint: 768,
    },
    high: {
      pbr: 1,
      post: 1,
      shadow: 3072,
      near: 270,
      leaf: 1,
      grass: 19000,
      trees: 800,
      treeR: 105,
      treeF: 460,
      far: 7000,
      cars: 26,
      peds: 28,
      sat: 1024,
      mat: 512,
      cell: 256,
      paint: 1024,
    },
  }[level];
  try {
    R = new THREE.WebGLRenderer({
      canvas: $("c"),
      antialias: level === "low" && !touch,
      powerPreference: gfx() === "high" ? "high-performance" : "default",
    });
  } catch {
    return die(
      Error("this browser has no WebGL 2. Try Chrome, Edge, Firefox or Safari with graphics acceleration on."),
    );
  }
  if (level === "medium") finer(0.68);
  if (level !== "low") shadeAll();
  R.debug.checkShaderErrors = !!navigator.webdriver;
  /* three questions to the graphics chip for every new shader, each of which waits for it: only the tests need the answers */ R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  R.toneMapping = THREE.CustomToneMapping;
  R.toneMappingExposure = 1.2;
  dprMax = Math.min(devicePixelRatio, { low: 0.9, medium: 1, high: 1.25 }[level]);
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
  if (level !== "low") view.clouds = new Clouds(view);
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
  addEventListener("resize", size);
  size();
  controls();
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
    audio.sleep(document.hidden || state !== "play");
    if (document.hidden) store(snap());
  });
  requestAnimationFrame(loop);
  if (hot?.playing) play();
}
function size() {
  const L = view.post?.keep;
  if (L) view.post.scale = Math.min(1, dpr / dprMax);
  R.setPixelRatio(L ? dprMax : dpr);
  R.setSize(innerWidth, innerHeight, false);
  view.resize(innerWidth, innerHeight);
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
let friend = null;
const together = async () => {
  friend ||= new (await import("./net/friend.js")).Friend(g, ui);
  if (navigator.webdriver) window.FRIEND = friend;
  friend.open();
};
function tick(dt) {
  if (!w_ok(dt)) return;
  g.step(dt);
  friend?.step(dt);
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
let fly = 0,
  pace = 1 / 60; // even steps: jitter in frame timing is not passed on to the ride
function loop(t) {
  requestAnimationFrame(loop);
  cool.tick(t);
  const C = cap();
  if (C) {
    if (t < due - 1.5) return;
    due = Math.max(t, due + 1000 / C);
    if (due - t > 1000 / C) due = t + 1000 / C;
  }
  const raw = Math.min(0.25, (t - last) / 1000);
  last = t;
  const c0 = performance.now();
  pace += (clamp(raw, 0.004, 0.05) - pace) * 0.18;
  const dt = raw > 0.06 ? 0.05 : pace;
  inp.frame(dt);
  if (state === "play") {
    const n = raw > 0.034 ? 2 : 1;
    for (let i = 1; i < n && w_ok(dt); i++) g.step(dt / n);
    if (n > 1) {
      if (!w_ok(dt)) return;
      g.step(dt / n);
      friend?.step(dt);
      ms.update(dt);
      view.setTime(g.time);
      g.camera(dt);
      view.update(g.p.x, g.p.z, dt);
      ui.frame(g, ms, dt);
    } else tick(dt);
  } else if (state === "title") {
    fly += dt * 0.035;
    const x = -470 + Math.sin(fly + 2.2) * 330,
      z = -1010 + Math.cos(fly + 2.2) * 330;
    view.setTime(16.1);
    const gy = g.w.ground(-470, -1000);
    view.cam.position.set(x, gy + 62, z);
    view.cam.lookAt(-560, gy + 6, -1090);
    view.update(-470, -1000, dt);
  } else return;
  if (!(++fn & 1) || (C && C < 40) || !R.shadowMap.ready) {
    R.shadowMap.needsUpdate = true;
    R.shadowMap.ready = 1;
  }
  cool.begin();
  view.render(dt);
  cool.end(performance.now() - c0);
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
    audio.keep = friend?.on;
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
    audio.keep = friend?.on;
    audio.sleep(o);
    if (!o && !touch) lock();
  }
}
function controls() {
  inp = new Input({ g, ui, touch, cfg, lock, state: () => state, pause });
  $("play").onclick = play;
  {
    const m = +(cfg("music") || 80),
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
  $("frb").onclick = together;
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
