// Play with one friend, without a server and without accounts: the two browsers talk to each other directly (WebRTC). An invitation is a piece of text that you send to your friend yourself.
// What travels: where you stand, how your body is bent, what you drive, short messages and, if you switch it on, your voice. Nothing is stored. The town's people, jobs and money stay your own.
import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { hasFolk, makeFolk, retire } from "../people/bodies.js";
import { MOODS, face } from "../people/face.js";
import { makeVehicle } from "../vehicles/makeVehicle.js";
import { VEH } from "../vehicles/vehicleData.js";
import { clamp, hyp } from "../world/world.js";

const BONES = [
    "hip",
    "chest",
    "head",
    "aL",
    "fL",
    "aR",
    "fR",
    "lL",
    "sL",
    "tL",
    "lR",
    "sR",
    "tR",
    "gL",
    "kL",
    "gR",
    "kR",
  ],
  N = BONES.length,
  HZ = 12,
  LATE = 0.13,
  R3 = (v) => Math.round(v * 1e3) / 1e3,
  num = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : 0),
  el = (t, p = {}, ...c) => {
    const e = Object.assign(document.createElement(t), p);
    e.append(...c);
    return e;
  },
  V = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  S = new THREE.Vector3(),
  Qb = new THREE.Quaternion();
// ---------- the invitation: the browser's own description of the connection, shortened ----------
const pump = async (b, T) =>
  new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new T("deflate-raw"))).arrayBuffer());
export const pack = async (d) => {
  const b = await pump(new TextEncoder().encode(d.type[0] + d.sdp), CompressionStream);
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return "CHITWAN-" + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const unpack = async (t) => {
  const m = /CHITWAN-([\w-]+)/.exec(t.replace(/\s+/g, ""));
  if (!m || m[1].length > 12e3)
    throw Error("This is not a code from this game. Copy all of it, from CHITWAN- to the end.");
  let s;
  try {
    s = new TextDecoder().decode(
      await pump(
        Uint8Array.from(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)),
        DecompressionStream,
      ),
    );
  } catch {
    throw Error("The code is not complete. Copy all of it, from CHITWAN- to the end.");
  }
  return { type: s[0] === "o" ? "offer" : "answer", sdp: s.slice(1) };
};
export class Friend {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    this.st = "off";
    this.buf = [];
    this.name = "";
    this.build();
    setInterval(() => this.beat(), 1000);
  }
  get on() {
    return this.st === "on";
  }
  // ---------- connecting ----------
  begin(far) {
    this.leave(1);
    const pc = (this.pc = new RTCPeerConnection({ iceServers: far ? [{ urls: "stun:stun.l.google.com:19302" }] : [] }));
    const live = (f) => (e) => {
      if (this.pc === pc) f(e);
    };
    pc.ondatachannel = live((e) => this.wire(e.channel));
    pc.ontrack = live((e) => {
      this.stream = e.streams[0] || new MediaStream([e.track]);
      this.sound();
    });
    pc.onnegotiationneeded = live(() => this.on && this.offer());
    pc.onconnectionstatechange = live(() => {
      const s = pc.connectionState;
      if (s === "disconnected" && this.on) this.ui.toast(`${this.name || "Your friend"}: weak connection…`);
      if (s === "failed" || s === "closed")
        this.on
          ? this.leave()
          : this.tell(
              "The two computers cannot reach each other. If you are not in the same house, choose “In different places” on both sides and make a new invitation. Some mobile and office networks never allow it.",
            );
    });
    return pc;
  }
  wire(c) {
    this[c.label === "s" ? "fast" : "sure"] = c;
    c.onmessage = (e) => {
      if (typeof e.data === "string" && e.data.length < 2e4)
        try {
          this.got(JSON.parse(e.data));
        } catch {}
    };
    const f = () => {
      if (this.fast?.readyState === "open" && this.sure?.readyState === "open" && !this.on) this.joined();
    };
    c.onopen = f;
    f();
    c.onclose = () => this.on && (c === this.fast || c === this.sure) && this.leave();
  }
  gathered(pc) {
    return new Promise((r) => {
      const f = () => pc.iceGatheringState === "complete" && r();
      pc.addEventListener("icegatheringstatechange", f);
      setTimeout(r, 4000);
      f();
    }).then(() => pack(pc.localDescription));
  }
  async invite(far) {
    const pc = this.begin(far);
    this.host = 1;
    this.st = "wait";
    this.wire(pc.createDataChannel("s", { ordered: false, maxRetransmits: 0 }));
    this.wire(pc.createDataChannel("c"));
    await pc.setLocalDescription(await pc.createOffer());
    return this.gathered(pc);
  }
  async accept(code, far) {
    const d = await unpack(code);
    if (d.type !== "offer") throw Error("This is an answer. It belongs in the box of the person who invited.");
    const pc = this.begin(far);
    this.host = 0;
    this.st = "wait";
    await pc.setRemoteDescription(d);
    await pc.setLocalDescription(await pc.createAnswer());
    return this.gathered(pc);
  }
  async finish(code) {
    const d = await unpack(code);
    if (d.type !== "answer") throw Error("This is an invitation, not the answer to yours.");
    if (this.pc?.signalingState !== "have-local-offer") throw Error("This invitation is used up. Make a new one.");
    await this.pc.setRemoteDescription(d);
  }
  joined() {
    this.st = "on";
    this.send({ t: "hi", n: this.me() });
    if (this.host) this.clock();
    this.ui.toast("Your friend is here. They are the violet dot on the map.");
    this.draw();
  }
  // the microphone comes later, over the line that already stands; both may start it at the same moment
  async offer() {
    try {
      this.making = 1;
      await this.pc.setLocalDescription();
      this.send({ t: "d", d: this.pc.localDescription });
    } catch (e) {
      console.warn("friend", e);
    } finally {
      this.making = 0;
    }
  }
  async hear(d) {
    if (!d || !/^(offer|answer)$/.test(d.type) || typeof d.sdp !== "string") return;
    const pc = this.pc,
      clash = d.type === "offer" && (this.making || pc.signalingState !== "stable");
    if (clash && this.host) return;
    await pc.setRemoteDescription(d);
    if (d.type === "offer") {
      await pc.setLocalDescription();
      this.send({ t: "d", d: pc.localDescription });
    }
  }
  async mic(on) {
    if (!on) {
      for (const t of this.mine?.getTracks() || []) t.enabled = false;
      this.talking = 0;
      return this.draw();
    }
    if (this.mine) {
      for (const t of this.mine.getTracks()) t.enabled = true;
      this.talking = 1;
      return this.draw();
    }
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error(
        "This page may not use the microphone. Voice works in the game that you start on your own computer; messages work here too.",
      );
    let s;
    try {
      s = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e) {
      throw Error(
        e.name === "NotFoundError"
          ? "No microphone was found."
          : "The browser does not allow the microphone here. Voice works in the game that you start on your own computer; messages work here too.",
        { cause: e },
      );
    }
    if (!this.on) {
      for (const t of s.getTracks()) t.stop();
      return;
    }
    this.mine = s;
    for (const t of s.getTracks()) this.pc.addTrack(t, s);
    this.talking = 1;
    this.draw();
  }
  sound() {
    this.voice?.stop();
    this.voice = null;
    if (this.stream && this.m && audio.ctx) this.voice = audio.friend(this.stream, this.m);
    this.voice?.mute(this.deaf);
    this.draw();
  }
  leave(quiet) {
    const was = this.on;
    if (was && !quiet) this.send({ t: "bye" });
    this.st = "off";
    const pc = this.pc;
    this.pc = this.fast = this.sure = null;
    try {
      pc?.close();
    } catch {}
    for (const t of this.mine?.getTracks() || []) t.stop();
    this.mine = this.stream = null;
    this.talking = 0;
    this.voice?.stop();
    this.voice = null;
    this.gone();
    this.g.mate = null;
    if (was && !quiet) this.ui.toast(`${this.name || "Your friend"} has left.`);
    if (!quiet) this.draw();
  }
  // ---------- what goes over the line ----------
  me() {
    return (this.nm?.value || "").trim().slice(0, 16) || (this.g.p.who === "richa" ? "Richa" : "Saurav");
  }
  send(o, c = this.sure) {
    if (c?.readyState === "open" && c.bufferedAmount < 6e4) c.send(JSON.stringify(o));
  }
  clock() {
    this.send({ t: "time", h: this.g.time, d: this.g.day, w: this.g.weather.wet || 0 });
  }
  text(s) {
    s = s.trim().slice(0, 160);
    if (!s || !this.on) return;
    this.send({ t: "say", s });
    this.ui.say(this.me(), s, "");
  }
  beat() {
    if (!this.on) return;
    this.beats = (this.beats || 0) + 1;
    if (performance.now() - (this.sent || 0) > 900) this.pose(1);
    if (this.host && this.beats % 10 === 0) this.clock();
    if (this.m && performance.now() - this.last > 8000 && !this.lost) {
      this.lost = 1;
      this.ui.toast(`${this.name || "Your friend"} is away for a moment.`);
    }
  }
  pose(away) {
    const { p } = this.g,
      m = p.mesh,
      B = m.userData.B,
      v = p.veh,
      b = [];
    this.sent = performance.now();
    if (!B) return;
    m.updateWorldMatrix(true, false);
    m.matrixWorld.decompose(V, Q, S);
    for (const n of BONES) {
      const q = B[n].quaternion;
      b.push(Math.round(q.x * 1e3), Math.round(q.y * 1e3), Math.round(q.z * 1e3), Math.round(q.w * 1e3));
    }
    const h = B.hip.position;
    this.send(
      {
        t: "s",
        w: m.userData.who,
        p: V.toArray().map(R3),
        q: Q.toArray().map(R3),
        h: [R3(h.x), R3(h.y), R3(h.z)],
        b,
        f: m.userData.feel?.mood || m.userData.base || "calm",
        a: away ? 1 : 0,
        r: this.g.places.room ? String(this.g.places.room.at?.n || "a house").slice(0, 40) : 0,
        v: v
          ? [
              v.k,
              v.sd ?? v.seed ?? 0,
              ...v.m.position.toArray().map(R3),
              ...v.m.quaternion.toArray().map(R3),
              R3(v.v || 0),
            ]
          : 0,
      },
      this.fast,
    );
  }
  got(o) {
    if (!o || typeof o !== "object") return;
    if (o.t === "d") return void this.hear(o.d).catch((e) => console.warn("friend", e));
    if (o.t === "bye") return this.leave();
    if (o.t === "hi") {
      this.name =
        String(o.n || "")
          .replace(/[^\p{L}\p{M}\p{N} .'-]/gu, "")
          .trim()
          .slice(0, 16) || "Friend";
      return this.draw();
    }
    if (o.t === "say") {
      const n = performance.now();
      if (typeof o.s !== "string" || n - (this.saidAt || -9e3) < 400) return;
      this.saidAt = n;
      return this.ui.say(this.name || "Friend", o.s.slice(0, 160), "", 6);
    }
    if (o.t === "time" && !this.host) {
      const { g } = this,
        h = num(o.h, 0, 24);
      if (Math.abs(((h - g.time + 36) % 24) - 12) > 0.06) g.time = h;
      g.day = num(o.d, 60, 3600) || 120;
      return;
    }
    if (
      o.t !== "s" ||
      !Array.isArray(o.p) ||
      !Array.isArray(o.q) ||
      !Array.isArray(o.b) ||
      o.b.length !== N * 4 ||
      !Array.isArray(o.h)
    )
      return;
    const s = {
      at: performance.now() / 1000,
      w: hasFolk(o.w) ? o.w : "s_red",
      p: [0, 1, 2].map((i) => num(o.p[i], -4e4, 4e4)),
      q: [0, 1, 2, 3].map((i) => num(o.q[i], -1, 1)),
      h: [0, 1, 2].map((i) => num(o.h[i], -2, 3)),
      b: o.b.map((v) => num(v, -1e3, 1e3)),
      f: Object.hasOwn(MOODS, o.f) ? o.f : "calm",
      r: o.r ? String(o.r).slice(0, 40) : 0,
      v:
        Array.isArray(o.v) && Object.hasOwn(VEH, o.v[0])
          ? [o.v[0], num(o.v[1], 0, 1e9) | 0, ...o.v.slice(2, 10).map((x) => num(x, -4e4, 4e4))]
          : 0,
    };
    this.last = performance.now();
    this.lost = 0;
    this.buf.push(s);
    if (this.buf.length > 8) this.buf.shift();
    this.g.mate = { x: s.p[0], z: s.p[2], room: s.r };
  }
  // ---------- drawing the friend ----------
  gone() {
    if (this.m) {
      this.m.removeFromParent();
      retire(this.m);
      this.m = null;
    }
    this.dropCar();
    this.buf = [];
    this.name = "";
  }
  dropCar() {
    const c = this.car;
    if (!c) return;
    this.car = null;
    c.removeFromParent();
  }
  step(dt) {
    if (!this.on) return;
    const now = performance.now();
    if (now - (this.sent || 0) > 1000 / HZ) this.pose();
    const L = this.buf;
    if (!L.length) return;
    const t = now / 1000 - LATE;
    while (L.length > 2 && L[1].at < t) L.shift();
    const a = L[0],
      b = L[1] || a,
      u = b === a ? 1 : clamp((t - a.at) / Math.max(0.001, b.at - a.at), 0, 1.15),
      g = this.g,
      jump = hyp(b.p[0] - a.p[0], b.p[2] - a.p[2]) > 30,
      k = jump ? 1 : u;
    if (!this.m || this.m.userData.who !== b.w) {
      if (this.m) {
        this.m.removeFromParent();
        retire(this.m);
      }
      this.m = makeFolk(b.w);
      g.scene.add(this.m);
      this.sound();
    }
    const m = this.m,
      B = m.userData.B;
    if (!this.voice && this.stream && audio.ctx) this.sound();
    m.visible = !b.r;
    m.position.set(a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k);
    m.quaternion.fromArray(a.q).normalize().slerp(Q.fromArray(b.q).normalize(), Math.min(1, k));
    for (let i = 0; i < N; i++) {
      const o = B[BONES[i]].quaternion;
      o.set(a.b[i * 4], a.b[i * 4 + 1], a.b[i * 4 + 2], a.b[i * 4 + 3]).normalize();
      Qb.set(b.b[i * 4], b.b[i * 4 + 1], b.b[i * 4 + 2], b.b[i * 4 + 3]).normalize();
      o.slerp(Qb, Math.min(1, k));
    }
    B.hip.position.set(...[0, 1, 2].map((i) => a.h[i] + (b.h[i] - a.h[i]) * Math.min(1, k)));
    const U = m.userData;
    U.base = b.f;
    U.say = this.voice ? this.voice.level() : 0;
    {
      const d = g.dist(b.r ? { x: 1e6, z: 0 } : m.position);
      if (d < 8) {
        const e = (U.look ||= [0, 0, 0]);
        e[0] = g.p.x;
        e[1] = g.p.y + 1.6;
        e[2] = g.p.z;
      } else U.look = null;
    }
    face(m, dt);
    if (b.v) {
      const key = b.v[0] + b.v[1];
      if (this.car?.userData.key !== key) {
        this.dropCar();
        this.car = makeVehicle(b.v[0], b.v[1]);
        this.car.userData.key = key;
        g.scene.add(this.car);
      }
      const w = a.v && a.v[0] === b.v[0] ? a.v : b.v,
        c = this.car,
        j = Math.min(1, k);
      c.position.set(w[2] + (b.v[2] - w[2]) * k, w[3] + (b.v[3] - w[3]) * k, w[4] + (b.v[4] - w[4]) * k);
      c.quaternion
        .set(w[5], w[6], w[7], w[8])
        .normalize()
        .slerp(Q.set(b.v[5], b.v[6], b.v[7], b.v[8]).normalize(), j);
      this.roll = (this.roll || 0) + (b.v[9] * dt) / 0.32;
      for (const q of c.userData.wheels || []) q.q.rotation.x = this.roll;
    } else this.dropCar();
    this.voice?.place(b.r ? 1e6 : null);
  }
  // ---------- the panel ----------
  tell(s) {
    if (this.note) this.note.textContent = s;
  }
  build() {
    const box = el("div", { id: "friend" });
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-labelledby", "frt");
    this.body = el("div");
    box.append(this.body);
    document.body.append(box);
    this.box = box;
    for (const n of ["keydown", "keyup"])
      box.addEventListener(n, (e) => {
        if (e.key === "Escape") {
          if (n === "keydown") this.close();
        }
        e.stopPropagation();
      });
    this.draw();
  }
  open() {
    this.draw();
    this.box.classList.add("on");
    this.body.querySelector("button")?.focus();
  }
  close() {
    this.box.classList.remove("on");
    document.getElementById("frb")?.focus();
  }
  draw(mode) {
    if (!this.body) return;
    const B = this.body,
      btn = (t, f, c = "") => {
        const b = el("button", { textContent: t, className: c });
        b.onclick = async () => {
          b.disabled = true;
          try {
            await f();
          } catch (e) {
            this.tell(e.message || String(e));
          }
          b.disabled = false;
        };
        return b;
      },
      note = (this.note = el("p", { className: "fn" }));
    note.setAttribute("role", "status");
    const keep = this.nm?.value;
    if (this.on) {
      const t = el("input", { maxLength: 160, placeholder: "Write a message", autocomplete: "off" });
      t.setAttribute("aria-label", "Message");
      const go = () => {
        this.text(t.value);
        t.value = "";
      };
      t.addEventListener("keydown", (e) => e.key === "Enter" && go());
      B.replaceChildren(
        el("h2", { id: "frt", textContent: `You are playing with ${this.name || "a friend"}` }),
        el(
          "div",
          { className: "btns" },
          btn(this.talking ? "Mute my microphone" : "Turn my microphone on", () => this.mic(!this.talking)),
          btn(this.deaf ? "Hear my friend" : "Mute my friend", () => {
            this.deaf = !this.deaf;
            this.voice?.mute(this.deaf);
            this.draw();
          }),
          btn("Go to my friend", () => this.visit()),
        ),
        el("div", { className: "frow" }, t, btn("Send", go)),
        el("p", {
          textContent:
            "The closer you stand, the louder you hear each other. Far apart it sounds like a phone call. Each of you has your own people, jobs, money and police.",
        }),
        note,
        el(
          "div",
          { className: "btns" },
          btn("Back to the game", () => this.close(), "main"),
          btn("Stop playing together", () => this.leave()),
        ),
      );
      return;
    }
    this.nm = el("input", {
      maxLength: 16,
      value: keep || "",
      placeholder: this.g.p.who === "richa" ? "Richa" : "Saurav",
      autocomplete: "off",
    });
    const far = el(
      "select",
      {},
      el("option", { value: "", textContent: "In the same house, same Wi-Fi" }),
      el("option", { value: "1", textContent: "In different places" }),
    );
    far.value = this.far || "";
    const why = el("p"),
      say = () => {
        this.far = far.value;
        why.textContent = far.value
          ? "Your two computers connect directly, so each can see the other's internet address (IP). To find the way, both ask a public server of Google (stun.l.google.com), which sees the address too. It hears and stores nothing of your talk."
          : "Your two computers connect directly over the Wi-Fi. No server is involved.";
      };
    far.onchange = say;
    say();
    const area = (v, ro) => {
        const a = el("textarea", { value: v, readOnly: ro, rows: 3, spellcheck: false });
        a.setAttribute("aria-label", ro ? "Code to send" : "Code from your friend");
        if (ro) a.onfocus = () => a.select();
        return a;
      },
      copy = (a) =>
        btn("Copy", async () => {
          try {
            await navigator.clipboard.writeText(a.value);
          } catch {
            a.select();
            if (!document.execCommand("copy")) return this.tell("Copy the marked text yourself: Ctrl C.");
          }
          this.tell("Copied. Send it to your friend, for example in a chat.");
        });
    const back = btn("Back", () => {
      this.leave(1);
      this.draw();
    });
    if (mode?.host) {
      const a = area(mode.host, 1),
        b = area("", 0);
      B.replaceChildren(
        el("h2", { id: "frt", textContent: "Invite a friend" }),
        el("p", {
          textContent: "1. Send this code to your friend. Anyone who has it can join you, so send it only to them.",
        }),
        a,
        copy(a),
        el("p", { textContent: "2. Your friend sends an answer back. Put it here." }),
        b,
        note,
        el(
          "div",
          { className: "btns" },
          btn(
            "Connect",
            async () => {
              await this.finish(b.value);
              this.tell("Connecting…");
            },
            "main",
          ),
          back,
        ),
      );
      return;
    }
    if (mode?.guest !== undefined) {
      const b = area("", 0),
        out = el("div");
      B.replaceChildren(
        el("h2", { id: "frt", textContent: "Join a friend" }),
        el("p", { textContent: "1. Put the invitation here." }),
        b,
        btn(
          "Make my answer",
          async () => {
            this.tell("One moment…");
            const a = area(await this.accept(b.value, !!far.value), 1);
            out.replaceChildren(
              el("p", {
                textContent:
                  "2. Send this answer back to your friend. Keep the game open: you are connected as soon as they put it in.",
              }),
              a,
              copy(a),
            );
            this.tell("");
          },
          "main",
        ),
        out,
        note,
        el("div", { className: "btns" }, back),
      );
      return;
    }
    B.replaceChildren(
      el("h2", { id: "frt", textContent: "Play with a friend" }),
      el("p", {
        textContent: "Two people, two computers, one Chitwan: see each other walk and drive, and talk. No account.",
      }),
      el("label", { className: "sl" }, "Your name ", this.nm),
      el("label", { className: "sl" }, "Where are you two? ", far),
      why,
      note,
      el(
        "div",
        { className: "btns" },
        btn(
          "Invite a friend",
          async () => {
            if (!globalThis.RTCPeerConnection) throw Error("This browser cannot connect directly.");
            this.tell("One moment…");
            this.draw({ host: await this.invite(!!far.value) });
          },
          "main",
        ),
        btn("I have an invitation", () => this.draw({ guest: 1 })),
        btn("Back to the game", () => this.close()),
      ),
    );
  }
  visit() {
    const { g } = this,
      p = g.p,
      s = this.buf.at(-1);
    if (!s) return;
    if (s.r) return this.tell("Your friend is inside a house right now.");
    if (p.mode !== "foot" || p.pose || p.mount || g.places.room || g.stars())
      return this.tell("Get out first, and shake off the police: then you can go there.");
    const a = Math.random() * 6.28;
    p.x = s.p[0] + Math.sin(a) * 2.2;
    p.z = s.p[2] + Math.cos(a) * 2.2;
    p.y = s.p[1] + 0.5;
    p.sp = 0;
    this.close();
  }
}
