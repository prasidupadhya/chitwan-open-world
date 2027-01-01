// Keyboard, mouse, gamepad and touch. All of them feed the same actions, and each one is tracked on its own: if a gamepad drops out while a key is held, you keep going.
import { audio } from "../audio/audio.js";
import { clipLen } from "../people/gestures.js";
import { yourself } from "../ui/stage.js";
import { clamp, hyp } from "../world/world.js";

const $ = (i) => document.getElementById(i),
  name = (id, to, icon) => {
    const b = $(id)?.querySelector("span");
    if (!b || b.textContent === to) return;
    b.textContent = to;
    $(id).querySelector("use").setAttribute("href", `#i-${icon}`);
  },
  KEY = 1,
  PAD = 2,
  TOUCH = 4,
  OLD = { ShiftRight: "ShiftLeft", NumpadEnter: "Enter" };
const MOVES = [
  ["Wave", "wave", 1, 0, "wave"],
  ["Clap", "clap", 3, 0, "clap"],
  ["Cheer", "cheer", 2, 0, "cheer"],
  ["Dance", "dance", 14, 1, "dance"],
  ["Dance, arms up", "dance2", 8, 1, "cheer"],
  ["Push-ups", "pushup", 8, 0, "pushup"],
  ["Salute", "salute", 1, 0, "salute"],
  ["Fold your arms", "fold", 5, 0, "fold"],
];
/** The controllers. A page inside another page is often not allowed to ask for them. */
const pads = () => {
  try {
    return navigator.getGamepads?.() || [];
  } catch {
    return [];
  }
};

export class Input {
  constructor(c) {
    // c: { g, ui, state(), pause(what), play(), lock(), cfg(), touch }
    Object.assign(this, c, {
      held: {},
      pad: { x: 0, y: 0, run: 0, b: [] },
      stick: { x: 0, y: 0, run: 0 },
      shift: -9e3,
    });
    this.I = c.g.input;
    this.K = this.I.keys;
    this.sens = (+c.cfg("sens") || 100) / 100;
    this.inv = c.cfg("inv") === "1" ? -1 : 1;
    this.keyboard();
    this.mouse();
    if (c.touch) this.fingers();
    addEventListener("gamepadconnected", () =>
      c.ui.toast("Gamepad ready. Left stick moves, right stick looks, Y gets in, A jumps, X hits."),
    );
    addEventListener("gamepaddisconnected", () => {
      this.free(PAD);
      this.pad = { x: 0, y: 0, run: 0, b: [] };
    });
  }
  // ---------- what is held down, by which device ----------
  hold(code, dev, on) {
    code = OLD[code] || code;
    const m = this.held[code] | 0;
    this.held[code] = on ? m | dev : m & ~dev;
    if (code !== "ShiftLeft") this.K[code] = this.held[code] ? 1 : 0;
  }
  free(dev) {
    for (const k in this.held) this.hold(k, dev, false);
    if (dev === KEY) {
      this.I.fire = 0;
    }
  }
  down(a, b) {
    return this.held[a] || this.held[b] ? 1 : 0;
  }
  auto(on, quiet) {
    if (!!this.I.auto === !!on) return;
    this.I.auto = on ? 1 : 0;
    if (!quiet)
      this.ui.toast(on ? "Running on. Steer with A, D or the mouse. Shift or S stops." : "Stopped running on.");
    audio.play("soft", 0.3);
  }
  frame(dt) {
    // once a frame: the devices become one movement
    const { I, K, g } = this,
      p = g.p;
    this.poll(dt);
    if (I.auto && (p.mode !== "foot" || p.pose || p.talk || p.climb || p.down || g.phone.on)) this.auto(0, 1);
    const S = this.stick,
      P = this.pad;
    if (this.touch) {
      const inVeh = p.mode === "veh" && !!p.veh;
      const hasRadio = inVeh && !!p.veh.s.radio;
      if (!inVeh) this.touchGas = this.touchBrake = 0;
      document.body.classList.toggle("in-veh", inVeh);
      document.body.classList.toggle("has-radio", hasRadio);
      const armed = p.weapon >= 2;
      if (inVeh) name("bA", "Gas", "gas");
      else name("bA", armed ? "Fire" : "Hit", armed ? "aim" : p.weapon ? "khukuri" : "fist");
      name("bJ", inVeh ? "Brake" : "Jump", inVeh ? "brake" : "jump");
      name("bE", inVeh ? "Exit" : "Use", inVeh ? "exit" : "hand");
      name("bAim", inVeh ? "Horn" : "Aim", inVeh ? "horn" : "aim");
      $("bAim").classList.toggle("held", !inVeh && p.aim > 1);
    }
    let x = this.down("KeyD", "ArrowRight") - this.down("KeyA", "ArrowLeft") + P.x + S.x,
      y = this.down("KeyW", "ArrowUp") - this.down("KeyS", "ArrowDown") + P.y + S.y + (this.touchGas || 0);
    if (this.touchBrake) y = -1; // the brake wins; standing still it reverses
    if (I.auto) {
      if (y < -0.3) this.auto(0);
      else y = 1;
    }
    I.x = clamp(x, -1, 1);
    I.y = clamp(y, -1, 1);
    K.ShiftLeft = this.held.ShiftLeft || I.auto || P.run || S.run ? 1 : 0;
  }
  // ---------- one press of anything ----------
  press(code) {
    const { g, ui } = this,
      p = g.p,
      st = this.state();
    code = OLD[code] || code;
    if (st === "title" && code === "Escape") return this.pause("pause");
    if (st === "title" || st === "load") return;
    if (st === "pause") {
      if (code === "Escape" && performance.now() - this.pausedAt > 350) this.pause("pause");
      return;
    }
    if (st === "garage") {
      if (code === "Escape" || code === "KeyE") ui.closeGarage();
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[code];
      if (d) this.move("garage", d);
      return;
    }
    if (code === "KeyM" || code === "Tab" || (st === "map" && code === "Escape")) return this.pause("map");
    if (st !== "play") return;
    if (g.talk.o && g.talk.key(code)) return;
    if (code === "KeyP" || (code === "Escape" && g.phone.on)) return g.phone.toggle();
    if (code === "Escape") return this.pause("pause");
    if (code === "ShiftLeft") {
      const t = performance.now();
      if (this.I.auto) {
        this.auto(0);
        this.shift = -9e3;
      } else {
        if (t - this.shift < 340 && p.mode === "foot" && !p.pose && !p.talk) this.auto(1);
        this.shift = t;
      }
      return;
    }
    if (code === "KeyC") {
      const o = g.talk.near();
      if (o) g.talk.start(o);
      else if (p.mode === "foot") ui.toast("Nobody is close enough to talk to.");
      return;
    }
    if (code === "KeyE" || code === "KeyF") g.use();
    else if (/^Digit[1-5]$/.test(code)) this.gear(+code[5] - 1);
    else if (code === "KeyQ") this.gear((p.weapon + 1) % (p.rifle ? 5 : 4));
    else if (code === "KeyH") {
      if (p.veh) {
        audio.play(p.veh.k === "bus" || p.veh.k === "truck" ? "bushorn" : p.veh.s.two ? "bikehorn" : "horn");
        g.honked = g.t;
        g.startle(32);
      }
    } else if (code === "KeyR") {
      if (p.mode === "veh" && p.veh?.s.radio) ui.toast(audio.radio());
      else ui.toast("Radio only plays inside cars and jeeps.");
    } else if (code === "KeyV") g.nextView();
    else if (code === "KeyT") {
      g.torch = !g.torch;
      ui.toast(g.torch ? "Torch on" : "Torch off");
    } else if (code === "KeyJ") {
      g.time = (g.time + 3) % 24;
      ui.toast("Three hours later.");
    } else if (code === "KeyN") {
      audio.mute(audio.on);
      ui.toast(audio.on ? "Sound on" : "Sound off");
    } else if (code === "KeyG") this.moves();
  }
  /** Everything in a menu that the arrows and the gamepad can stand on. */
  stops(menu) {
    return [...$(menu).querySelectorAll("button,input,summary")].filter((e) => e.offsetParent && !e.disabled);
  }
  move(menu, d) {
    const L = this.stops(menu);
    L[(L.indexOf(document.activeElement) + d + L.length) % L.length]?.focus();
  }
  gear(i) {
    const p = this.g.p;
    if (p.weapon === i && !p.draw) return;
    if (i === 4 && !p.rifle)
      return void this.g.ui.toast("No ranger rifle yet. The job The Convoy near Sauraha gives you one.");
    if (this.g.selectWeapon) this.g.selectWeapon(i);
    else {
      p.weapon = i;
      audio.play(i === 1 ? "draw" : "soft", i === 1 ? 1 : 0.35);
    }
  }
  moves() {
    const { g, ui } = this,
      p = g.p;
    if (p.mode !== "foot" || p.mount || p.pose || p.swim || p.down) return;
    const look = {};
    ui.menu(
      "What will you do?",
      "Move to stop. Dance, and people around you join in.",
      MOVES.map((q) => ({ n: q[0], icon: q[4] })),
      (i) => {
        const q = MOVES[i];
        p.emote = { k: q[1], t: 0, T: clipLen(q[1]) * q[2], crowd: q[3] };
      },
      { as: "tiles", stage: yourself(g, look), look: (i) => (look.clip = MOVES[i][1]) },
    );
  }
  // ---------- keyboard ----------
  keyboard() {
    addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName),
        st = this.state();
      if (typing) {
        if (e.code === "Escape") document.activeElement.blur();
        if (st === "play" || (st === "map" && e.code !== "Escape")) return;
      }
      if (st === "play" && ["Space", "ArrowUp", "ArrowDown", "Tab", "Quote", "Slash"].includes(e.code))
        e.preventDefault();
      if (e.repeat) return;
      if ((st === "play" && !this.g.talk.o) || /Shift/.test(e.code)) this.hold(e.code, KEY, true);
      else if (st === "play") this.hold(e.code, KEY, true);
      this.press(e.code);
    });
    addEventListener("keyup", (e) => {
      this.hold(e.code, KEY, false);
      if (/Meta|Control|Alt/.test(e.code)) this.free(KEY);
    }); // a Mac never reports keys let go while Cmd is down
    addEventListener("blur", () => {
      this.free(KEY);
      this.free(TOUCH);
      this.auto(0, 1);
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.free(KEY);
        this.auto(0, 1);
      }
    });
  }
  look(dx, dy, s) {
    const { g } = this;
    s *= this.sens;
    if (g.scoped()) s /= g.zoomOf() * 0.85;
    g.camYaw -= dx * s;
    g.camPitch = clamp(g.camPitch + dy * s * this.inv, -0.62, 1.3);
    g.lookM = (g.lookM || 0) + Math.abs(dx) + Math.abs(dy);
    if (g.lookM > 26 || (!g.p.veh && !g.p.mount)) g.lookT = 0;
  }
  // ---------- mouse ----------
  mouse() {
    const c = $("c"),
      { g, I } = this;
    let drag = null;
    const locked = () => document.pointerLockElement === c;
    c.addEventListener("mousedown", (e) => {
      if (this.state() !== "play" || g.p.talk) return;
      if (g.phone.on) {
        drag = [e.clientX, e.clientY];
        return;
      }
      if (!locked()) {
        this.lock();
        drag = [e.clientX, e.clientY];
        if (this.canLock) return;
      }
      if (e.button === 0) I.fire = 1;
      if (e.button === 2) g.p.aim = 9;
    }); // the click that takes the mouse back is not a punch
    addEventListener("mouseup", (e) => {
      drag = null;
      if (e.button === 0) I.fire = 0;
      if (e.button === 2) g.p.aim = Math.min(g.p.aim, 0.1);
    });
    addEventListener("mousemove", (e) => {
      if (this.state() !== "play") return;
      if (locked()) this.look(clamp(e.movementX, -120, 120), clamp(e.movementY, -120, 120), 0.0024);
      else if (drag) {
        this.look(e.clientX - drag[0], e.clientY - drag[1], 0.005);
        drag = [e.clientX, e.clientY];
      }
    });
    c.addEventListener("contextmenu", (e) => e.preventDefault());
    c.addEventListener(
      "wheel",
      (e) => {
        if (g.zoomStep(-Math.sign(e.deltaY))) return;
        g.camD = clamp(g.camD + Math.sign(e.deltaY) * 0.5, 2.4, 9);
      },
      { passive: true },
    );
    const let_ = document.exitPointerLock?.bind(document);
    if (let_)
      document.exitPointerLock = () => {
        this.ours = performance.now();
        let_();
      }; // the game itself lets go of the mouse for menus; only when you do it (Escape, another window) does it pause
    document.addEventListener("pointerlockchange", () => {
      if (locked()) {
        this.canLock = 1;
        return;
      }
      I.fire = 0;
      if (
        performance.now() - (this.ours ?? -9e3) > 700 &&
        this.state() === "play" &&
        !g.talk.o &&
        !g.phone.on &&
        g.p.mode !== "dead"
      )
        this.pause("pause");
    });
  }
  // ---------- touch (Android & iOS multi-touch safe) ----------
  fingers() {
    const { g, I, stick: S } = this,
      st = $("stick"),
      kn = $("knob"),
      c = $("c");
    let sid = null,
      lid = null,
      lx = 0,
      ly = 0,
      tap = -9e3;
    const unlockAudio = () => {
      if (audio.ctx?.state === "suspended") audio.ctx.resume().catch(() => {});
    };
    const mv = (e) => {
      if (e.pointerId !== sid) return;
      const r = st.getBoundingClientRect();
      let x = ((e.clientX - r.left) / r.width) * 2 - 1,
        y = ((e.clientY - r.top) / r.height) * 2 - 1;
      const l = hyp(x, y);
      if (l > 1) {
        x /= l;
        y /= l;
      }
      S.x = Math.abs(x) < 0.12 ? 0 : x;
      S.y = Math.abs(y) < 0.12 ? 0 : -y;
      S.run = l > 0.9 && !g.p.veh ? 1 : 0;
      const travel = r.width * 0.28;
      kn.style.transform = `translate(${(x * travel).toFixed(1)}px,${(y * travel).toFixed(1)}px)`;
    };
    st.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      unlockAudio();
      if (sid !== null) return;
      sid = e.pointerId;
      st.setPointerCapture(sid);
      const t = performance.now();
      if (I.auto) this.auto(0);
      else if (t - tap < 320 && !g.p.veh) this.auto(1);
      tap = t;
      mv(e);
    });
    st.addEventListener("pointermove", mv);
    for (const n of ["pointerup", "pointercancel", "lostpointercapture"])
      st.addEventListener(n, (e) => {
        if (sid !== null && e.pointerId !== undefined && e.pointerId !== sid) return;
        sid = null;
        S.x = S.y = S.run = 0;
        kn.style.transform = "";
      });
    c.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" || this.state() !== "play") return;
      e.preventDefault();
      unlockAudio();
      if (lid !== null || e.pointerId === sid) return;
      lid = e.pointerId;
      lx = e.clientX;
      ly = e.clientY;
    });
    c.addEventListener("pointermove", (e) => {
      if (e.pointerId !== lid) return;
      e.preventDefault();
      this.look(e.clientX - lx, e.clientY - ly, 0.0062);
      lx = e.clientX;
      ly = e.clientY;
    });
    for (const n of ["pointerup", "pointercancel"])
      c.addEventListener(n, (e) => {
        if (e.pointerId === lid) lid = null;
      });
    c.addEventListener("gesturestart", (e) => e.preventDefault());
    const B = (id, on, off) => {
        const b = $(id);
        if (!b) return;
        let pid = null;
        b.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          e.stopPropagation();
          unlockAudio();
          pid = e.pointerId;
          b.setPointerCapture(pid);
          on();
        });
        for (const n of ["pointerup", "pointercancel", "lostpointercapture"])
          b.addEventListener(n, (e) => {
            if (pid !== null && e.pointerId !== undefined && e.pointerId !== pid) return;
            pid = null;
            off?.();
          });
      },
      key = (k) => () => this.press(k);
    B(
      "bA",
      () => {
        if (g.p.mode === "veh") this.touchGas = 1;
        else I.fire = 1;
      },
      () => {
        this.touchGas = 0;
        I.fire = 0;
      },
    );
    B(
      "bJ",
      () => {
        if (g.p.mode === "veh") this.touchBrake = 1;
        else this.hold("Space", TOUCH, true);
      },
      () => {
        this.touchBrake = 0;
        this.hold("Space", TOUCH, false);
      },
    );
    B("bE", key("KeyE"));
    B("bW", key("KeyQ"));
    B("bM", key("KeyM"));
    B("bP", key("KeyP"));
    B("bC", key("KeyC"));
    B("bV", key("KeyV"));
    B("bPause", () => this.pause("pause"));
    B("bRadio", key("KeyR"));
    B("bAim", () => {
      if (g.p.mode === "veh") this.press("KeyH");
      else g.p.aim = g.p.aim > 1 ? 0 : 9;
    });
  }
  // ---------- gamepad (standard layout: Xbox names) ----------
  poll(dt) {
    const L = pads();
    let q = null;
    for (const p of L)
      if (p?.connected && (p.mapping === "standard" || p.axes.length >= 4)) {
        q = p;
        break;
      }
    if (!q) return;
    const { g, I } = this,
      P = this.pad,
      p = g.p,
      dz = (v) => {
        const a = Math.abs(v);
        return a < 0.14 ? 0 : (Math.sign(v) * (a - 0.14)) / 0.86;
      },
      b = (i) => q.buttons[i]?.pressed || (q.buttons[i]?.value || 0) > 0.4,
      val = (i) => q.buttons[i]?.value || 0,
      B = q.buttons.map((_, i) => b(i)),
      hit = (i) => B[i] && !P.b[i],
      let_ = (i) => !B[i] && P.b[i],
      st = this.state(),
      menu =
        st === "title"
          ? $("pausep").classList.contains("on")
            ? "pausep"
            : "title"
          : st === "garage"
            ? "garage"
            : st === "pause"
              ? "pausep"
              : g.phone.on
                ? "phone"
                : g.talk.L
                  ? "topt"
                  : null;
    const ax = dz(q.axes[0] || 0),
      ay = dz(q.axes[1] || 0);
    if (menu) {
      P.x = P.y = P.run = 0;
      P.wait = Math.max(0, (P.wait || 0) - dt);
      const d = hit(13) || hit(15) ? 1 : hit(12) || hit(14) ? -1 : !P.wait && Math.abs(ay) > 0.6 ? Math.sign(ay) : 0;
      if (d) {
        P.wait = 0.22;
        this.move(menu, d);
      }
      if (hit(0)) ($(menu).contains(document.activeElement) ? document.activeElement : this.stops(menu)[0])?.click();
      if (hit(1)) {
        if (menu === "title") $("backb")?.click();
        else this.press("Escape");
      }
      P.b = B;
      return;
    }
    if (st === "map") {
      if (hit(1) || hit(8)) this.press("KeyM");
      P.b = B;
      return;
    }
    if (st !== "play") {
      P.b = B;
      return;
    }
    const v = p.veh;
    P.x = ax;
    P.y = v ? clamp(val(7) - val(6) + (Math.abs(ay) > 0.5 && !val(7) && !val(6) ? -ay : 0), -1, 1) : -ay;
    P.run = !v && hyp(q.axes[0], q.axes[1]) > 0.93 ? 1 : 0;
    const rx = dz(q.axes[2] || 0),
      ry = dz(q.axes[3] || 0),
      k = p.aim > 1 ? 0.45 : 1;
    if (rx || ry)
      this.look(
        Math.sign(rx) * Math.abs(rx) ** 1.7 * 1250 * dt * k,
        Math.sign(ry) * Math.abs(ry) ** 1.7 * 800 * dt * k,
        0.0024,
      );
    if (hit(0)) this.hold("Space", PAD, true);
    if (let_(0)) this.hold("Space", PAD, false);
    if (hit(11)) this.hold("KeyB", PAD, true);
    if (let_(11)) this.hold("KeyB", PAD, false);
    if (!v) {
      if (hit(2) || hit(7)) I.fire = 1;
      if (let_(2) || let_(7)) I.fire = 0;
      if (hit(6)) p.aim = 9;
      if (let_(6)) p.aim = Math.min(p.aim, 0.1);
    }
    for (const [i, code] of [
      [3, "KeyE"],
      [1, "KeyC"],
      [5, "KeyQ"],
      [8, "KeyM"],
      [9, "Escape"],
      [12, "KeyP"],
      [14, "KeyV"],
      [15, "KeyR"],
      [13, "KeyG"],
    ])
      if (hit(i)) this.press(code);
    if (hit(4)) this.gear((p.weapon + (p.rifle ? 4 : 3)) % (p.rifle ? 5 : 4));
    if (hit(10)) {
      if (v) this.press("KeyH");
      else this.auto(!I.auto);
    }
    P.b = B;
  }
}
