// Sound: recordings, played with care. Engines are loops rebuilt from real exhaust pulses at three speeds and mixed by rpm; beds fade with place and hour; songs stream from files.

import { loadEngine } from "./engineSound.js";
import { Loop, Motor } from "./motors.js";
import { S } from "./soundList.js";
import { B, R, SR, SYN } from "./synthesis.js";
import { clamp } from "../world/world.js";

export let A,
  out,
  wet,
  musicG,
  fxG,
  L = { x: 0, z: 0, yaw: 0 },
  hint = null,
  last = {},
  pack = null,
  index = {},
  songs = {},
  wait = new Map();

let early = null;
/** Turns a recording into sound. Before the first click a browser gives no sound card, but it does decode. */
const decode = (bytes) => (A || (early ||= new OfflineAudioContext(1, 1, SR))).decodeAudioData(bytes);

const cut = (k) => {
  const e = index[k];
  return pack.slice(e[0], e[0] + e[1]).arrayBuffer();
}; // the pack is a Blob: the browser keeps it, not the game

export function get(k) {
  // decoded the first time it is wanted; null until ready
  const b = B.get(k);
  if (b) return b;
  if (SYN[k]) {
    const s = SYN[k]();
    B.set(k, s);
    return s;
  }
  if (!pack || !index[k] || wait.has(k)) return null;
  wait.set(
    k,
    cut(k)
      .then(decode)
      .then(
        (b) => {
          B.set(k, b);
          wait.delete(k);
        },
        () => {
          index[k] = null;
          wait.delete(k);
        },
      ),
  );
  return null;
}

// heard in the first minutes: decoded before the game starts, everything else when it is first wanted
const FIRST = [
  ...["road", "grass", "gravel", "leaf"].flatMap((s) => [0, 1, 2, 3, 4].map((i) => `step_${s}${i}`)),
  "whoosh0",
  "punch0",
  "punch1",
  "punch2",
  "body0",
  "coin0",
  "horn_car0",
  "crash0",
  "E_bike_idle",
  "E_bike0",
  "E_bike1",
  "E_bike2",
  "E_diesel_idle",
  "E_diesel0",
  "E_diesel1",
  "E_diesel2",
  "E_car_idle",
  "E_car0",
  "E_car1",
  "E_car2",
  "elephant",
  "peacock",
];

export let fineOK = false;

// ---------- music: whole songs, streamed ----------
export const SONGS = {
  sanjh: "Sanjh ko Narayani",
  bazaar: "Bazaar Khyali",
  dohori: "Ukali Orali Dohori",
  selo: "Damphu Selo",
  tharu: "Lathi Nach",
  raat: "Raat ko Sadak",
  vihan: "Jungle ko Vihan",
  bhaag: "Bhaag!",
};

export const loud = (d, far = 34) =>
  Math.min(1, 4 / Math.max(d, 0.1)) * Math.max(0, Math.min(1, (far - d) / (far * 0.35)));

const live = new Set();

let vb = null,
  vi = {},
  talk_ = null,
  talkOwner = null,
  talkSeq = 0,
  deadTalk = new WeakSet(),
  talkPrio = 0,
  talkEnd = 0,
  activeSfx = 0;

let br_ = null,
  dkS,
  dkM,
  voG;

const duck = (sec) => {
  const T = A.currentTime;
  for (const [g, v] of [
    [dkM, 0.38],
    [dkS, 0.6],
  ]) {
    g.gain.cancelScheduledValues(T);
    g.gain.setTargetAtTime(v, T, 0.07);
    g.gain.setTargetAtTime(1, T + sec + 0.1, 0.35);
  }
};

const vc = new Map(),
  lv = new Map();

export const STATIONS = [
  { n: "Radio Narayani", l: ["bazaar", "sanjh", "selo", "dohori"] },
  { n: "Lok Dohori FM", l: ["dohori", "selo", "tharu"] },
  { n: "Raat FM", l: ["raat", "sanjh"] },
  { n: "Tharu Beats 101", l: ["tharu", "bazaar"] },
];

const MINE = { n: "My music", l: [], mine: 1 };

class Tape {
  constructor() {
    this.e = new Audio();
    this.e.preload = "auto";
    this.g = A.createGain();
    this.g.gain.value = 0;
    A.createMediaElementSource(this.e).connect(this.g).connect(musicG);
    this.id = null;
  }
  play(id, url, v, from = 0) {
    this.id = id;
    this.e.src = url;
    this.e.currentTime = from;
    const p = this.e.play();
    p?.catch?.(() => {
      this.id = null;
    });
    this.g.gain.cancelScheduledValues(A.currentTime);
    this.g.gain.setTargetAtTime(v, A.currentTime, 0.5);
  }
  vol(v, t = 0.5) {
    this.g.gain.setTargetAtTime(v, A.currentTime, t);
  }
  stop(t = 0.6) {
    if (!this.id) return;
    this.id = null;
    this.vol(0, t);
    const e = this.e;
    clearTimeout(this.z);
    this.z = setTimeout(() => {
      if (!this.id) e.pause();
    }, t * 5000);
  }
  get over() {
    return !this.id || this.e.ended || this.e.error;
  }
}

let me_,
  npc,
  lp = {},
  tapes = null,
  cur = null,
  mode = "",
  quiet = 6,
  station = 0,
  inCar = false,
  evT = 3,
  janT = 0,
  vol = { m: 0.25, s: 1 },
  lastSong = "";

const url = (id) => songs[id] || null,
  start = (id, u, v) => {
    if (!tapes || !u) return;
    const t = tapes.find((t) => t !== cur) || tapes[0];
    cur?.stop(0.5);
    clearTimeout(t.z);
    t.play(id, u, v);
    cur = t;
    lastSong = id;
  };

const pickOf = (l) => {
  const q = l.filter((k) => k !== lastSong);
  return (q.length ? q : l)[(R() * (q.length || l.length)) | 0];
};

export const audio = {
  on: true,
  get ctx() {
    return A;
  },
  stations: STATIONS,
  load(bin, idx, urls) {
    pack = bin;
    index = idx;
    songs = urls;
  },
  /** Decodes the sounds of the first minutes. */
  async prepare() {
    FIRST.forEach(get);
    await Promise.all(wait.values());
  },
  mine(files) {
    for (const f of files) MINE.l.push([f.name.replace(/\.[^.]+$/, ""), URL.createObjectURL(f)]);
    if (MINE.l.length && !STATIONS.includes(MINE)) STATIONS.push(MINE);
    if (MINE.l.length) {
      station = STATIONS.indexOf(MINE);
      cur?.stop(0.2);
      cur = null;
    }
    return MINE.l.length;
  },
  init() {
    if (A) {
      A.resume();
      return;
    }
    try {
      A = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SR, latencyHint: "balanced" });
    } catch {
      return;
    }
    const c = A.createDynamicsCompressor();
    c.threshold.value = -12;
    c.knee.value = 10;
    c.ratio.value = 5;
    c.attack.value = 0.004;
    c.release.value = 0.18;
    this.master = A.createGain();
    this.master.gain.value = this.on ? 0.9 : 0;
    out = A.createGain();
    out.connect(c).connect(this.master).connect(A.destination);
    fxG = A.createGain();
    fxG.gain.value = vol.s;
    dkS = A.createGain();
    fxG.connect(dkS).connect(out);
    musicG = A.createGain();
    musicG.gain.value = vol.m;
    dkM = A.createGain();
    musicG.connect(dkM).connect(out);
    voG = A.createGain();
    voG.gain.value = vol.s;
    voG.connect(out); /* speech has its own way out, so everything else can step back while somebody talks */
    const n = (SR * 1.3) | 0,
      ir = A.createBuffer(2, n, SR);
    for (let h = 0; h < 2; h++) {
      const d = ir.getChannelData(h);
      let y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR,
          k = 0.25 + 0.6 * Math.exp(-t * 5);
        y += (R() * 2 - 1 - y) * k;
        d[i] = t < 0.012 ? 0 : y * Math.exp(-t * 4.6) * 0.5;
      }
    }
    wet = A.createConvolver();
    wet.normalize = true;
    wet.buffer = ir;
    const wg = A.createGain();
    wg.gain.value = 0.9;
    wet.connect(wg).connect(fxG);
    me_ = new Motor();
    me_.fine = 1;
    loadEngine(A).then((ok) => (fineOK = ok));
    npc = [new Motor(), new Motor(), new Motor()];
    for (const [k, n, f] of [
      ["wind", "L_wind", 900],
      ["leaves", "L_leaves"],
      ["river", "L_river"],
      ["cricket", "L_cricket"],
      ["frog", "L_frog"],
      ["birds", "L_birds"],
      ["forest", "L_forest"],
      ["fly", "L_fly"],
      ["traffic", "L_traffic", 2600],
      ["crowd", "L_crowd", 3200],
      ["fry", "L_fry"],
      ["skid", "L_skid"],
      ["gravel", "L_gravel"],
      ["tyre", "L_roll", 700],
      ["siren", "L_siren"],
      ["janti", "L_janti"],
      ["rain", "L_rain"],
      ["fire", "L_fire"],
      ["prop", "E_duke2"],
    ])
      lp[k] = new Loop(n, f);
    tapes = [new Tape(), new Tape()];
  },
  volume(m, s) {
    vol = { m, s };
    if (A) {
      musicG.gain.setTargetAtTime(m, A.currentTime, 0.05);
      fxG.gain.setTargetAtTime(s, A.currentTime, 0.05);
      voG.gain.setTargetAtTime(s, A.currentTime, 0.05);
    }
  },
  get vol() {
    return vol;
  },
  listen(x, z, yaw) {
    L.x = x;
    L.z = z;
    L.yaw = yaw;
  },
  from(o) {
    hint = o;
  },
  panOf(o) {
    const dx = o.x - L.x,
      dz = o.z - L.z,
      d = Math.hypot(dx, dz) || 1;
    return clamp(((dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw)) / d) * Math.min(1, d / 6), -1, 1) * 0.8;
  },
  voices(bin, idx) {
    vb = bin;
    vi = idx || {};
  }, // recorded speech: one block of small files, decoded when first spoken
  get ducked() {
    return dkM ? dkM.gain.value : 1;
  },
  has: (who, key) => !vb || !!vi[who]?.[key],
  level(m) {
    const q = lv.get(m);
    if (!q) return A && A.state === "running" ? 0 : 0.35 + 0.35 * Math.sin(performance.now() * 0.019);
    q.a.getFloatTimeDomainData(q.b);
    let s = 0;
    for (const x of q.b) s += x * x;
    return Math.min(1, Math.sqrt(s / q.b.length) * 9);
  }, // how loud somebody is speaking right now, for the mouth
  // every voice comes from the mouth it belongs to: full within four metres, then weaker as in the open air, duller through the distance, a moment late, from the right side. (The figures follow voice.js of Open City Streets, MIT.)
  ear(cam) {
    if (!A) return;
    const e = cam.matrixWorld.elements,
      T = A.currentTime;
    // Keep Web Audio 3D listener synced with camera for true positional SFX
    const lis = A.listener;
    if (lis) {
      if (lis.positionX) {
        lis.positionX.setTargetAtTime(e[12], T, 0.03);
        lis.positionY.setTargetAtTime(e[13], T, 0.03);
        lis.positionZ.setTargetAtTime(e[14], T, 0.03);
        lis.forwardX.setTargetAtTime(-e[8], T, 0.03);
        lis.forwardY.setTargetAtTime(-e[9], T, 0.03);
        lis.forwardZ.setTargetAtTime(-e[10], T, 0.03);
        lis.upX.setTargetAtTime(e[4], T, 0.03);
        lis.upY.setTargetAtTime(e[5], T, 0.03);
        lis.upZ.setTargetAtTime(e[6], T, 0.03);
      } else if (lis.setPosition) {
        lis.setPosition(e[12], e[13], e[14]);
        lis.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]);
      }
    }
    if (!live.size) return;
    for (const o of live) {
      o.m.getWorldPosition(o.p);
      const x = o.p.x - e[12],
        y = o.p.y + 1.55 - e[13],
        z = o.p.z - e[14],
        d = Math.hypot(x, y, z),
        n = Math.max(d, 0.3),
        k = o.first ? 0 : 0.06,
        set = (a, b) => (k ? a.setTargetAtTime(b, T, k) : a.setValueAtTime(b, T));
      set(o.pan.positionX, (x * e[0] + y * e[1] + z * e[2]) / n);
      set(o.pan.positionY, (x * e[4] + y * e[5] + z * e[6]) / n);
      set(o.pan.positionZ, (x * e[8] + y * e[9] + z * e[10]) / n - Math.max(0, 1.4 - d));
      set(o.air.frequency, Math.max(2400, 15000 - 260 * d));
      set(o.lag.delayTime, 0.05 + Math.min(d, 60) / 343);
      set(o.vol.gain, 1.5 * loud(d, o.far));
      o.first = 0;
    }
  },
  // Central speech manager: strictly one active voice at a time (no overlap). Higher priority cleanly interrupts lower.
  /** Is somebody speaking, or this one mesh? */
  speechActive(m = null) {
    return !!(talk_ && A && A.currentTime < talkEnd && (!m || talkOwner === m));
  },
  stopSpeech(m = null) {
    if (m) deadTalk.add(m);
    if (!m || talkOwner === m) talkSeq++;
    if (talk_ && (!m || talkOwner === m)) {
      try {
        talk_.stop();
      } catch {}
      talk_ = null;
      talkOwner = null;
      talkPrio = 0;
      talkEnd = 0;
    }
  },
  say(who, key, v = 1, m = null, far = 0, prio = 1) {
    if (m && deadTalk.has(m)) return -1;
    const q = vi[who]?.[key];
    if (!q || !vb) return 0;
    const now = A ? A.currentTime : 0;
    if (talk_ && now < talkEnd) {
      if (prio < talkPrio) return -1;
      if (prio === talkPrio && prio < 3) return -1;
    }
    const seq = ++talkSeq,
      k = who + key,
      go = (b) => {
        if (seq !== talkSeq || (m && deadTalk.has(m))) return;
        const tNow = A.currentTime;
        if (talk_ && tNow < talkEnd) {
          if (prio < talkPrio || (prio === talkPrio && prio < 3)) return;
          try {
            talk_.stop();
          } catch {}
        }
        const s = A.createBufferSource(),
          g = A.createGain();
        s.buffer = b;
        g.gain.value = v * 1.5;
        const dl = A.createDelay(0.3);
        dl.delayTime.value = 0.05;
        if (m && far) {
          const pan = new PannerNode(A, { panningModel: "HRTF", rolloffFactor: 0, positionZ: -1 }),
            air = A.createBiquadFilter();
          air.type = "lowpass";
          air.Q.value = -3;
          dl.delayTime.value = 0.05;
          const o = { m, pan, air, lag: dl, vol: g, far, first: 1, p: m.position.clone() };
          g.gain.value = 0;
          s.connect(dl).connect(air).connect(pan).connect(g).connect(voG);
          live.add(o);
          s.addEventListener("ended", () => {
            live.delete(o);
            if (talk_ === s) {
              talk_ = null;
              talkOwner = null;
              talkPrio = 0;
              talkEnd = 0;
            }
            setTimeout(() => {
              for (const n of [dl, air, pan, g]) n.disconnect();
            }, 400);
          });
        } else {
          s.connect(g).connect(dl).connect(voG);
          s.addEventListener("ended", () => {
            if (talk_ === s) {
              talk_ = null;
              talkOwner = null;
              talkPrio = 0;
              talkEnd = 0;
            }
          });
        }
        if (v > 0.5) duck(b.duration);
        if (m) {
          const an = A.createAnalyser(),
            hp = A.createBiquadFilter();
          hp.type = "highpass";
          hp.frequency.value = 700;
          hp.Q.value = -3;
          an.fftSize = 512;
          s.connect(hp).connect(an);
          /* lips move 50 ms before the sound, and shut on m and b: a hummed m is loud but has nothing above 700 Hz */ lv.set(
            m,
            { a: an, b: new Float32Array(512) },
          );
          s.onended = () => {
            if (lv.get(m)?.a === an) lv.delete(m);
          };
        }
        talk_ = s;
        talkOwner = m;
        talkPrio = prio;
        talkEnd = tNow + b.duration + 0.08;
        s.start();
      };
    if (A && v > 0.03 && A.state === "running") {
      if (vc.has(k)) go(vc.get(k));
      else
        vb.slice(q[0], q[0] + q[1])
          .arrayBuffer()
          .then((b) => A.decodeAudioData(b))
          .then((b) => {
            vc.set(k, b);
            if (vc.size > 40) vc.delete(vc.keys().next().value);
            go(b);
          })
          .catch(() => {});
    }
    return q[2];
  },
  tuneTo(i) {
    station = i;
    if (!inCar) return;
    mode = "";
    cur?.stop(0.2);
    cur = null;
    if (i >= 0) {
      mode = "radio";
      this.tune();
    }
  },
  shot(k, v, rate = 1, pan = 0, room = 0, dull = 0, pos = null) {
    if (activeSfx >= 24) return false;
    const b = get(k);
    if (!b) return false;
    activeSfx++;
    const s = A.createBufferSource(),
      g = A.createGain();
    s.buffer = b;
    s.playbackRate.value = rate;
    g.gain.value = v;
    let tail = g;
    if (dull) {
      const f = A.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = dull;
      s.connect(f).connect(g);
    } else s.connect(g);
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.z)) {
      // rolloffFactor: 0 because game.vol(o) already applies distance attenuation (avoids double falloff)
      const p3 = new PannerNode(A, {
        panningModel: "equalpower",
        distanceModel: "inverse",
        refDistance: 4,
        maxDistance: 110,
        rolloffFactor: 0,
        positionX: pos.x,
        positionY: pos.y ?? 1.2,
        positionZ: pos.z,
      });
      g.connect(p3).connect(fxG);
      tail = p3;
    } else {
      const p = A.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(fxG);
      tail = p;
    }
    if (room) {
      const w = A.createGain();
      w.gain.value = room;
      g.connect(w).connect(wet);
    }
    s.onended = () => {
      activeSfx = Math.max(0, activeSfx - 1);
      try {
        tail.disconnect();
      } catch {}
    };
    s.start();
    return true;
  },
  play(n, v = 1, src = null) {
    const h = src || hint;
    hint = null;
    const q = S[n];
    if (!A || v <= 0.02 || !q || A.state !== "running") return;
    const T = A.currentTime;
    if (T - (last[n] || -1) < 0.05) return;
    last[n] = T;
    let i = (R() * q[1]) | 0;
    if (q[1] > 1 && i === last[n + "#"]) i = (i + 1) % q[1];
    last[n + "#"] = i;
    const far = 1 - Math.min(1, v);
    this.shot(
      q[1] ? q[0] + i : q[0],
      v * q[2],
      q[3] + R() * (q[4] - q[3]),
      h ? this.panOf(h) : 0,
      q[5] * (0.6 + far),
      h && far > 0.4 ? 7000 - far * 5200 : 0,
      h && Number.isFinite(h.x) ? h : null,
    );
  },
  breath(lv, rate, t) {
    // your own breath after a sprint: soft, low, in and out; no hiss
    if (!A || A.state !== "running") return 0;
    if (!br_) {
      if (lv < 0.02) return 0;
      const b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate),
        d = b.getChannelData(0);
      let y = 0;
      for (let i = 0; i < d.length; i++) {
        y += (Math.random() * 2 - 1 - y) * 0.35;
        d[i] = y;
      }
      const s = A.createBufferSource(),
        f = A.createBiquadFilter(),
        g = A.createGain();
      s.buffer = b;
      s.loop = true;
      f.type = "bandpass";
      f.frequency.value = 700;
      f.Q.value = 0.8;
      g.gain.value = 0;
      s.connect(f).connect(g).connect(fxG);
      s.start();
      br_ = { f, g, p: 0, t };
    }
    const B = br_;
    B.p += (t - B.t) * rate;
    B.t = t;
    const u = B.p % 1,
      out = u > 0.45,
      e = out ? Math.sin(((u - 0.45) / 0.55) * Math.PI) ** 1.3 : Math.sin((u / 0.45) * Math.PI) ** 1.6 * 0.6;
    B.g.gain.setTargetAtTime(lv * e * 0.5, A.currentTime, 0.03);
    B.f.frequency.setTargetAtTime(out ? 560 : 820, A.currentTime, 0.05);
    return out ? e * lv : 0;
  },
  step(surf, v) {
    if (!A || v < 0.02) return;
    const k = {
      road: "road",
      dirt: "gravel",
      gravel: "gravel",
      rock: "gravel",
      sand: "grass",
      grass: "grass",
      field: "grass",
      forest: "leaf",
      wood: "wood",
    }[surf];
    if (surf === "water") this.shot("splash" + ((R() * 5) | 0), v * 0.8, 1.5 + R() * 0.4, 0, 0);
    else {
      this.st = (this.st || 0) + 1 + ((R() * 2) | 0);
      this.shot(`step_${k || "road"}${this.st % 5}`, v * 1.5, 0.9 + R() * 0.2, (R() - 0.5) * 0.14, 0);
    }
  },
  drive(v) {
    if (!A) return;
    if (!v) {
      me_.set("car", 0, 0, 0);
      lp.skid.set(0, 1, 0, 0.05);
      lp.gravel.set(0, 1, 0, 0.1);
      lp.tyre.set(0, 1, 0, 0.1);
      return;
    }
    me_.set(v.k, v.rpm, v.load, v.off ? 0 : 0.5);
    const s = Math.abs(v.v);
    lp.skid.set(
      v.road && !v.boat ? clamp(v.skid - 0.25, 0, 1) * 0.5 * clamp(s / 6, 0, 1) : 0,
      0.85 + clamp(s / 50, 0, 0.4),
      0,
      0.05,
    );
    lp.gravel.set(v.road ? 0 : clamp(s / 14, 0, 1) * 0.5, 0.75 + s * 0.02, 0, 0.1);
    lp.tyre.set(v.road && !v.boat ? clamp(s / 30, 0, 1) ** 1.3 * 0.3 : 0, 0.7 + s * 0.014, 300 + s * 30, 0.1);
  },
  others(L2) {
    if (!A) return;
    npc.forEach((m, i) => {
      const o = L2[i];
      o ? m.set(o.k, o.rpm, 0.35, o.vol * 0.4, this.panOf(o)) : m.set("car", 0, 0, 0);
    });
  },
  siren(v) {
    if (A) lp.siren.set(v * 0.3, 1, 0, 0.2);
  },
  prop(v, r = 1, o = null) {
    if (A) lp.prop.set(v * 0.9, r * 0.9, 2600, 0.25);
    void o;
  },
  fire(v) {
    if (A) lp.fire.set(v * 0.5, 1, 0, 0.4);
  },
  fry(v) {
    if (A) lp.fry.set(v * 0.5, 1, 0, 0.4);
  },
  band(n, v) {
    janT = 0.9;
    this.janV = v * 0.55;
  }, // the wedding band; called on every beat while it is near
  world(o, dt) {
    // o: night 0-1, river 0-1, forest 0-1, town 0-1, speed, indoor, park, hour, chase
    if (!A) return;
    const q = o.indoor ? 0.12 : 1,
      day = 1 - o.night,
      dawn = Math.max(0, 1 - Math.abs(o.hour - 6.6) / 2.2),
      wild = Math.max(o.forest, o.park ? 0.7 : 0),
      dusk = Math.max(0, 1 - Math.abs(o.hour - 18.6) / 1.6);
    lp.rain.set((o.rain || 0) * 0.5 * (o.indoor ? 0.3 : 1), 1, o.indoor ? 700 : 9000);
    lp.wind.set((0.03 + (o.speed / 36) ** 2 * 0.55 + o.high * 0.14) * q, 0.85 + o.speed * 0.008, 500 + o.speed * 45);
    lp.river.set(o.river * 0.5 * q);
    lp.leaves.set(o.forest * 0.08 * q);
    lp.birds.set(day * (0.05 + dawn * 0.2 + (1 - o.town) * 0.1) * (1 - wild * 0.7) * q);
    lp.forest.set(day * wild * (0.3 + dawn * 0.2) * q);
    lp.cricket.set((o.night * 0.85 + dusk * 0.3) * (0.05 + (1 - o.town) * 0.06 + wild * 0.08) * q);
    lp.frog.set(o.night * (o.river * 0.16 + wild * 0.05) * q);
    lp.fly.set(day * wild * 0.02 * q);
    lp.traffic.set(o.town * (1 - o.night * 0.55) * 0.13 * q);
    lp.crowd.set(o.town * (1 - o.night * 0.8) * 0.09 * (o.indoor ? 3 : 1));
    janT -= dt;
    lp.janti.set(janT > 0 ? this.janV : 0, 1, 0, 0.25);
    if ((evT -= dt) < 0 && !o.indoor) {
      evT = 2.5 + R() * 6;
      const pan = (R() - 0.5) * 1.6,
        r = R();
      let k,
        v = 0.3 + R() * 0.5;
      if (o.night > 0.6)
        k =
          wild > 0.4
            ? r < 0.3
              ? "owl"
              : r < 0.42
                ? "jackal"
                : r < 0.5
                  ? "deer"
                  : null
            : r < 0.22
              ? "dogfar"
              : r < 0.3
                ? "owl"
                : null;
      else if (wild > 0.4)
        k =
          r < 0.3
            ? "bird"
            : r < 0.46
              ? "cuckoo"
              : r < 0.58
                ? "peacock"
                : r < 0.68
                  ? "langur"
                  : r < 0.74
                    ? "wing"
                    : null;
      else if (dawn > 0.3)
        k =
          r < 0.3
            ? "roosterfar"
            : r < 0.42
              ? "rooster"
              : r < 0.56
                ? "bell"
                : r < 0.74
                  ? "crow"
                  : r < 0.86
                    ? "bird"
                    : null;
      else
        k =
          r < 0.2
            ? "crow"
            : r < 0.36
              ? "bird"
              : o.town > 0.3
                ? r < 0.48
                  ? "horn"
                  : r < 0.55
                    ? "bikehorn"
                    : r < 0.6
                      ? "bikebell"
                      : r < 0.65
                        ? "laugh"
                        : null
                : r < 0.5
                  ? "hen"
                  : r < 0.6
                    ? "cow"
                    : r < 0.68
                      ? "goat"
                      : null;
      if (/horn|dog|laugh|cow/.test(k)) v *= 0.35;
      if (k) {
        const q = S[k];
        this.shot(
          q[1] ? q[0] + ((R() * q[1]) | 0) : q[0],
          v * q[2] * 0.6,
          q[3] + R() * (q[4] - q[3]),
          pan,
          Math.min(1, q[5] * 1.6),
          4200,
        );
      }
    }
    this.score(o, dt);
  },
  score(o, dt) {
    // Radio plays ONLY while inside a radio-equipped car or jeep (inCar === true). Never on foot or on a bike.
    const want = o.chase ? "chase" : inCar ? (station < 0 ? "none" : "radio") : o.busy ? "none" : "place";
    if (want !== mode) {
      const was = mode;
      mode = want;
      if (want === "chase") {
        start("bhaag", url("bhaag"), 0.85);
        return;
      }
      if (want === "none") {
        cur?.stop(0.2);
        cur = null;
        return;
      }
      if (want === "place" && (was === "chase" || was === "radio")) {
        cur?.stop(was === "radio" ? 0.08 : 0.9);
        cur = null;
        quiet = 18 + R() * 16;
      }
      if (want === "radio") quiet = 0;
    }
    if (want === "chase" && cur?.over) start("bhaag", url("bhaag"), 0.85);
    if (want === "radio" && (!cur || cur.over)) this.tune();
    if (want === "place") {
      if (cur && !cur.over) {
        quiet = 35 + R() * 45;
        return;
      }
      if ((quiet -= dt) > 0) return;
      const id =
        o.park || o.forest > 0.6
          ? "vihan"
          : o.night > 0.5
            ? pickOf(["raat", "sanjh"])
            : o.hour > 16.5
              ? "sanjh"
              : pickOf(["bazaar", "selo", "sanjh"]);
      const amb = Math.max(0.55, vol.m * 2.2);
      start(id, url(id), (o.park ? 0.45 : 0.32) * (amb / Math.max(vol.m, 0.05)));
      quiet = 40;
    }
  },
  tune() {
    if (!inCar) return;
    const s = STATIONS[station];
    if (!s) return;
    if (s.mine) {
      const t = s.l[(this.mi = (this.mi ?? -1) + 1) % s.l.length];
      start("m:" + t[0], t[1], 0.8);
      return;
    }
    const id = pickOf(s.l);
    start(id, url(id), 1);
  },
  ride(on) {
    const next = !!on;
    if (inCar && !next) {
      // Stop car radio immediately when exiting the vehicle
      if (mode === "radio") {
        cur?.stop(0.04);
        if (cur) cur.e.pause();
        cur = null;
        mode = "";
      }
    }
    inCar = next;
    if (inCar && station >= 0) {
      mode = "radio";
      this.tune();
    }
  },
  inCar: () => inCar,
  title() {
    if (tapes && (!cur || cur.over)) start("sanjh", url("sanjh"), 0.5);
  },
  radio() {
    if (!A) return "";
    if (!inCar) return "Radio works inside cars and jeeps.";
    station = station >= STATIONS.length - 1 ? -1 : station + 1;
    if (station < 0) {
      mode = "";
      cur?.stop(0.15);
      cur = null;
      return "Radio off";
    }
    mode = "radio";
    this.tune();
    return `${STATIONS[station].n}${lastSong ? `: ${lastSong.startsWith("m:") ? lastSong.slice(2) : SONGS[lastSong]}` : ""}`;
  },
  sting(good) {
    if (A) {
      cur?.vol(0.12, 0.05);
      setTimeout(() => cur?.vol(mode === "place" ? 0.3 : 0.8, 0.8), 3200);
      this.shot(good ? "M_win" : "M_lose", 1.5);
    }
  },
  tuned: () => station,
  now: () => (cur && !cur.over ? cur.id : null),
  mute(m) {
    this.on = !m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, A.currentTime, 0.05);
  },
  sleep(on) {
    if (!A) return;
    if (on) {
      A.suspend();
      for (const t of tapes || []) t.e.pause();
    } else {
      A.resume();
      fxG.gain.setTargetAtTime(vol.s, A.currentTime, 0.1);
      if (cur?.id && (mode !== "radio" || inCar)) cur.e.play()?.catch?.(() => {});
    }
  },
  bytes() {
    let n = 0;
    for (const b of B.values()) n += b.length * 4;
    return n;
  },
  names: () => Object.keys(index),
  kinds: () => S,
  decode: async (k) => {
    get(k);
    await wait.get(k);
    return B.get(k);
  },
};
