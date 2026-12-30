// The phone. Everything in it is invented for the game: the apps, the people, the posts and the web pages.

import { audio } from "../audio/audio.js";
import { FILE } from "../engine/assets.js";
import { LANDMARKS } from "../gameplay/missions.js";
import { FEED, NEWS, PEOPLE, POSTS, REPLY, VIDEOS, WIKI } from "./phoneContent.js";
import { hyp } from "../world/world.js";
import { searchPlaces } from "./placeSearch.js";
import { TASKS } from "../gameplay/today.js";

const $ = (i) => document.getElementById(i),
  any = (a) => a[(Math.random() * a.length) | 0],
  rs = (n) => "रु " + Math.round(n).toLocaleString("en-IN");

const h = (t, a = {}, ...k) => {
  const e = document.createElement(t);
  for (const [n, v] of Object.entries(a))
    n.startsWith("on")
      ? e.addEventListener(n.slice(2), v)
      : n === "class"
        ? (e.className = v)
        : n === "style"
          ? (e.style.cssText = v)
          : v !== false && v != null && e.setAttribute(n, v === true ? "" : v);
  e.append(...k.flat(9).filter((x) => x != null && x !== false));
  return e;
};

const I = {
  heart:
    "M12 21C5 15.500 2.500 12.500 2.500 8.800 2.500 6 4.600 4 7.200 4c1.900 0 3.700 1 4.800 2.700C13.100 5 14.900 4 16.800 4c2.600 0 4.700 2 4.700 4.800 0 3.700-2.500 6.700-9.500 12.200z",
  chat: "M4 4h16v12H9l-5 4z",
  cam: "M4 7h4l2-3h4l2 3h4v12H4zM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z",
  play: "M7 4l13 8-13 8z",
  home: "M3 12 12 4l9 8v9h-6v-6H9v6H3z",
  find: "M10 3a7 7 0 1 0 4.300 12.500L20 21.200 21.200 20l-5.700-5.700A7 7 0 0 0 10 3zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z",
  pin: "M12 22 5 12a8 8 0 1 1 14 0zM12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  pay: "M3 6h18v12H3zM3 9h18v3H3z",
  car: "M3 15l2-6h14l2 6v4h-3v-2H6v2H3zM7 14h2v-2H7zm8 0h2v-2h-2z",
  note: "M9 4l11-2v13a3 3 0 1 1-2-2.800V7L11 8.500V18a3 3 0 1 1-2-2.800z",
  globe:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2c1.500 0 3 3.500 3 8s-1.500 8-3 8-3-3.500-3-8 1.500-8 3-8zM3 11h18v2H3z",
  swap: "M7 7h11l-3-3 1.500-1.500L22 8l-5.500 5.500L15 12l3-3H7zm10 10H6l3 3-1.500 1.500L2 16l5.500-5.500L9 12l-3 3h11z",
  people:
    "M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm8 0a3.500 3.500 0 1 0 0-7v7zM1 20c0-4 3-7 7-7s7 3 7 7zm15 0h7c0-4-3-6.500-7-6.500 1 2 1.500 4 0 6.500z",
  work: "M9 4h6v3h6v13H3V7h6zm2 3h2V6h-2zM3 12h18v2H3z",
  back: "M15 4l-8 8 8 8 1.500-1.500L10 12l6.500-6.500z",
  send: "M3 20l18-8L3 4v6l12 2-12 2z",
  plus: "M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z",
};

const ic = (n, c = "") => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("class", "i " + c);
  s.setAttribute("aria-hidden", "true");
  p.setAttribute("d", I[n]);
  s.append(p);
  return s;
};

const pic = (n) => FILE(`phone/${n}.jpg`);

export class Phone {
  constructor(g, save = {}) {
    this.g = g;
    this.on = false;
    this.liked = new Set(save.liked || []);
    this.mine = [];
    this.known = save.known || [];
    this.chats = {};
    this.fol = save.fol ?? 214;
    g.ui.g = g;
    this.app = "home";
    this.unread = 2;
    $("phone").addEventListener("wheel", (e) => e.stopPropagation(), { passive: true });
  }
  saved() {
    return { liked: [...this.liked], known: this.known, fol: this.fol };
  }
  me() {
    return PEOPLE[this.g.p.who];
  }
  pal() {
    return this.g.p.who === "richa" ? "saurav" : "richa";
  }
  toggle() {
    this.on ? this.close() : this.open();
  }
  open() {
    const p = this.g.p;
    if (p.mode === "dead" || p.down || p.talk) return;
    this.on = true;
    p.call = p.mode === "foot" && !p.mount && !this.g.places.room;
    $("phone").classList.add("on");
    document.exitPointerLock?.();
    this.show("home");
    this.tick = setInterval(() => this.clock(), 1000);
    audio.play("soft", 0.4);
  }
  close() {
    if (!this.on) return;
    this.on = false;
    this.g.p.call = false;
    $("phone").classList.remove("on");
    clearInterval(this.tick);
    this.vid?.pause();
    this.selfie(false);
    if ($("phone").contains(document.activeElement)) document.activeElement.blur();
    this.g.ui.relock?.();
  }
  clock() {
    const t = this.g.time,
      H = t | 0;
    const e = $("pclock");
    if (e) e.textContent = `${((H + 11) % 12) + 1}:${String(((t % 1) * 60) | 0).padStart(2, "0")}`;
  }
  friend(name, body) {
    if (!this.known.some((k) => k[0] === name)) {
      this.known.push([name, body || ""]);
      this.fol++;
      this.unread++;
      this.g.ui.toast(`${name} follows you on Tasbir. Press P for your phone.`);
      this.g.ui.save?.();
    }
  }
  show(app, ...a) {
    this.app = app;
    this.vid?.pause();
    this.vid = null;
    this.selfie(false);
    const s = $("pscreen");
    s.replaceChildren(...[this["a_" + app](...a)].flat());
    s.scrollTop = 0;
    $("phone").classList.toggle("dark", app === "home" || app === "camera" || app === "hera");
    this.clock();
  }
  bar(t, right, back = "home") {
    return h(
      "header",
      {},
      h("button", { "aria-label": "Back", onclick: () => this.show(back) }, ic("back")),
      h("strong", {}, t),
      right || h("span"),
    );
  }
  a_home() {
    const A = [
        ["tasbir", "Tasbir", "heart", "#d6336c,#f08c2e"],
        ["chautari", "Chautari", "people", "#2f6bd8,#4a90e2"],
        ["hera", "HeraTube", "play", "#c9211e,#e8493f"],
        ["kura", "Kura", "chat", "#1f9d61,#46c48a"],
        ["camera", "Camera", "cam", "#4a4f57,#7b838e"],
        ["map", "Map", "pin", "#0f8b8d,#35b8a6"],
        ["khoj", "Khoj", "globe", "#5b46c9,#8571e6"],
        ["work", "Kaam", "work", "#b4531c,#e58a3a"],
        ["pay", "Sajilo Pay", "pay", "#1e8e3e,#5bb974"],
        ["taxi", "Tuk Tuk", "car", "#c98a00,#ffc93c"],
        ["radio", "Radio", "note", "#a83279,#d38312"],
        ["swap", "Switch", "swap", "#31465a,#5b7a95"],
      ],
      t = this.g.time | 0;
    return [
      h(
        "div",
        { class: "phero", style: `background-image:url(${pic("sunset")})` },
        h("b", { id: "pclock" }),
        h("span", {}, `Bharatpur, ${t > 10 && t < 17 ? "clear, 31°" : t > 5 && t < 20 ? "clear, 26°" : "clear, 21°"}`),
      ),
      h(
        "div",
        { class: "pgrid" },
        A.map(([k, n, i, c]) =>
          h(
            "button",
            { onclick: () => (k === "map" ? (this.close(), this.g.ui.openMap()) : this.show(k)) },
            h(
              "i",
              { style: `background:linear-gradient(145deg,${c})` },
              ic(i),
              k === "kura" && this.unread ? h("em", {}, this.unread) : null,
            ),
            n,
          ),
        ),
      ),
    ];
  }
  face(k) {
    return h("img", { class: "face", src: pic(PEOPLE[k]?.[2] || k), alt: "" });
  }
  post([who, img, text, likes, when, com], i, src) {
    const id = who + img,
      L = () => this.liked.has(id),
      n = h("b", {}),
      b = h("button", { "aria-label": "Like", onclick: () => like() }, ic("heart")),
      up = () => {
        b.classList.toggle("on", L());
        n.textContent = `${(likes + (L() ? 1 : 0)).toLocaleString("en-US")} likes`;
      },
      like = (f) => {
        if (f && L()) return;
        L() ? this.liked.delete(id) : this.liked.add(id);
        up();
        this.g.ui.save?.();
      };
    up();
    let last = 0;
    const I_ = h("img", {
      class: "shot",
      src: src || pic(img),
      alt: text,
      onclick: () => {
        const t = performance.now();
        if (t - last < 380) like(1);
        last = t;
      },
    });
    const list = h(
        "div",
        { class: "coms" },
        com.map((c) => {
          const [a, ...r] = c.split(": ");
          return h("p", {}, h("b", {}, PEOPLE[a]?.[0] || a), " " + r.join(": "));
        }),
      ),
      inp = h("input", {
        placeholder: "Add a comment",
        "aria-label": "Add a comment",
        maxlength: 120,
        onkeydown: (e) => {
          if (e.key === "Enter" && inp.value.trim()) {
            list.append(h("p", {}, h("b", {}, this.me()[0]), " " + inp.value.trim()));
            com.push(`${this.me()[0]}: ${inp.value.trim()}`);
            inp.value = "";
          }
        },
      });
    return h(
      "article",
      {},
      h("div", { class: "who" }, this.face(who), h("b", {}, PEOPLE[who][0]), h("small", {}, when)),
      I_,
      h("div", { class: "acts" }, b, h("button", { "aria-label": "Comment", onclick: () => inp.focus() }, ic("chat"))),
      n,
      h("p", {}, h("b", {}, PEOPLE[who][0]), " " + text),
      list,
      inp,
    );
  }
  a_tasbir() {
    const st = ["asmita", "bikash", "nisha", "nabin", "puja", "momo"];
    return [
      h(
        "header",
        {},
        h("button", { "aria-label": "Home", onclick: () => this.show("home") }, ic("back")),
        h("strong", { class: "logo" }, "Tasbir"),
        h("button", { "aria-label": "Your profile", onclick: () => this.show("profile") }, this.face(this.g.p.who)),
      ),
      h(
        "div",
        { class: "stories" },
        h("button", { onclick: () => this.show("camera") }, h("i", {}, ic("plus")), "You"),
        st.map((k) =>
          h("button", { onclick: () => this.show("story", k) }, h("i", { class: "ring" }, this.face(k)), PEOPLE[k][0]),
        ),
      ),
      ...this.mine.map((m, i) => this.post([this.g.p.who, "mine" + i, m.t, m.n, "now", m.c], i, m.src)),
      ...POSTS.filter((p) => p[0] !== this.g.p.who).map((p, i) => this.post(p, i)),
    ];
  }
  a_story(k) {
    const q = POSTS.find((p) => p[0] === k);
    const t = setTimeout(() => this.app === "story" && this.show("tasbir"), 4500);
    return h(
      "div",
      {
        class: "story",
        onclick: () => {
          clearTimeout(t);
          this.show("tasbir");
        },
      },
      h("div", { class: "prog" }, h("i")),
      h("img", { src: pic(q[1]), alt: q[2] }),
      h("p", {}, h("b", {}, PEOPLE[k][0]), " " + q[2]),
    );
  }
  a_profile() {
    const m = this.me(),
      P = POSTS.map((p) => p[1]).filter((_, i) => i % 2);
    return [
      this.bar(m[0], null, "tasbir"),
      h(
        "div",
        { class: "prof" },
        this.face(this.g.p.who),
        h("div", {}, h("b", {}, this.mine.length + 6), "posts"),
        h("div", {}, h("b", {}, this.fol), "followers"),
        h("div", {}, h("b", {}, 180 + this.known.length), "following"),
      ),
      h(
        "p",
        { class: "pad" },
        h("b", {}, m[1]),
        h("br"),
        this.g.p.who === "richa"
          ? "Bharatpur. Books, bikes, and one very good pair of glasses."
          : "Bharatpur-10. If it has wheels, I have an opinion.",
      ),
      this.known.length
        ? h(
            "p",
            { class: "pad" },
            "New followers: " +
              this.known
                .slice(-4)
                .map((k) => k[0])
                .join(", "),
          )
        : null,
      h(
        "div",
        { class: "tiles" },
        this.mine.map((q) => h("img", { src: q.src, alt: q.t })),
        P.map((q) => h("img", { src: pic(q), alt: "" })),
      ),
    ];
  }
  a_chautari() {
    const me = this.me(),
      box = h("div"),
      inp = h("input", {
        placeholder: `What's on your mind, ${me[1]}?`,
        "aria-label": "Write a post",
        maxlength: 160,
        onkeydown: (e) => {
          if (e.key === "Enter" && inp.value.trim()) {
            box.prepend(card([me[1], me[2], inp.value.trim(), null]));
            inp.value = "";
          }
        },
      });
    const card = ([n, f, t, im]) => {
      let c = 12 + ((t.length * 7) % 240),
        on = 0;
      const b = h(
        "button",
        {
          onclick: () => {
            on ^= 1;
            b.textContent = `${on ? "Liked" : "Like"} · ${c + on}`;
            b.classList.toggle("on", !!on);
          },
        },
        `Like · ${c}`,
      );
      return h(
        "article",
        { class: "card" },
        h(
          "div",
          { class: "who" },
          h("img", { class: "face", src: pic(f), alt: "" }),
          h("b", {}, n),
          h("small", {}, any(["just now", "1 h", "4 h", "yesterday"])),
        ),
        h("p", {}, t),
        im ? h("img", { class: "shot", src: pic(im), alt: "" }) : null,
        h(
          "div",
          { class: "row" },
          b,
          h(
            "button",
            {
              onclick: (e) => {
                e.target.textContent = "Shared";
              },
            },
            "Share",
          ),
        ),
      );
    };
    box.append(...FEED.map(card));
    return [this.bar("Chautari"), h("div", { class: "pad" }, inp), box];
  }
  a_hera() {
    return [
      this.bar("HeraTube"),
      ...VIDEOS.map((v, i) =>
        h(
          "button",
          { class: "vid", onclick: () => this.show("watch", i) },
          h("img", { src: pic(v[0] + "_p"), alt: "" }),
          h("span", {}, h("b", {}, v[1]), h("small", {}, `${PEOPLE[v[2]][1]} · ${v[3]} · ${v[4]}`)),
        ),
      ),
    ];
  }
  a_watch(i) {
    const v = VIDEOS[i],
      e = (this.vid = h("video", {
        src: FILE(`phone/${v[0]}.webm`),
        loop: true,
        playsinline: true,
        controls: true,
        class: "shot",
      }));
    e.muted = true;
    e.play()?.catch?.(() => {});
    let on = 0;
    const b = h(
      "button",
      {
        onclick: () => {
          on ^= 1;
          b.textContent = on ? "Subscribed" : "Subscribe";
          b.classList.toggle("on", !!on);
        },
      },
      "Subscribe",
    );
    return [
      this.bar("HeraTube", null, "hera"),
      e,
      h(
        "div",
        { class: "pad" },
        h("b", {}, v[1]),
        h("br"),
        h("small", {}, `${v[3]} · ${v[4]}`),
        h("div", { class: "who" }, this.face(v[2]), h("b", {}, PEOPLE[v[2]][1]), b),
      ),
      ...VIDEOS.filter((_, k) => k !== i).map((q) =>
        h(
          "button",
          { class: "vid", onclick: () => this.show("watch", VIDEOS.indexOf(q)) },
          h("img", { src: pic(q[0] + "_p"), alt: "" }),
          h("span", {}, h("b", {}, q[1]), h("small", {}, q[3])),
        ),
      ),
    ];
  }
  a_kura() {
    this.unread = 0;
    const L = [
      [this.pal(), PEOPLE[this.pal()][1], "Are you coming to the river or not?"],
      ["asmita", "Asmita Gurung", "Did you see the rhino video?"],
      ["bikash", "Bikash Shrestha", "Bro. Gym. 5 am."],
      ["momo", "Momo Didi", "Your plate is ready."],
      ...this.known.map((k) => ["", k[0], "Hi! It's me from the street."]),
    ];
    return [
      this.bar("Kura"),
      ...L.map(([k, n, t]) =>
        h(
          "button",
          { class: "vid chat", onclick: () => this.show("chat", k, n, t) },
          k ? this.face(k) : h("i", { class: "face letter" }, n[0]),
          h("span", {}, h("b", {}, n), h("small", {}, this.chats[n]?.at(-1)?.[1] || t)),
        ),
      ),
    ];
  }
  a_chat(k, n, first) {
    const C = (this.chats[n] ||= [[0, first]]),
      box = h("div", { class: "msgs" }),
      draw = () => {
        box.replaceChildren(...C.map(([me, t]) => h("p", { class: me ? "me" : "" }, t)));
        $("pscreen").scrollTop = 1e5;
      },
      say = (t) => {
        C.push([1, t]);
        draw();
        audio.play("soft", 0.3);
        const r = REPLY.find(([x]) => x.test(t))[1];
        setTimeout(
          () => {
            C.push([0, any(r)]);
            if (this.on && this.app === "chat") {
              draw();
              audio.play("soft", 0.4);
            } else {
              this.unread++;
              this.g.ui.toast(`${n}: ${C.at(-1)[1]}`);
            }
          },
          900 + Math.random() * 1500,
        );
      };
    const inp = h("input", {
        placeholder: "Message",
        "aria-label": "Message",
        maxlength: 140,
        onkeydown: (e) => {
          if (e.key === "Enter" && inp.value.trim()) {
            say(inp.value.trim());
            inp.value = "";
          }
        },
      }),
      Q = k === this.pal() ? ["On my way!", "Momo first?", "Bring the bike"] : ["Namaste!", "Momo?", "Bye"];
    setTimeout(draw);
    return [
      this.bar(n, null, "kura"),
      box,
      h(
        "div",
        { class: "quick" },
        Q.map((q) => h("button", { onclick: () => say(q) }, q)),
      ),
      h(
        "div",
        { class: "send" },
        inp,
        h(
          "button",
          {
            "aria-label": "Send",
            onclick: () => {
              if (inp.value.trim()) {
                say(inp.value.trim());
                inp.value = "";
              }
            },
          },
          ic("send"),
        ),
      ),
    ];
  }
  selfie(on) {
    this.g.p.lens = on || null;
  }
  a_camera(self = false) {
    const v = h("canvas", { class: "view", width: 330, height: 440 }),
      g = v.getContext("2d"),
      src = $("c");
    this.selfie(self ? "self" : "world");
    this.view = () => {
      if (this.app !== "camera") return;
      const W = src.width,
        H = src.height,
        w = Math.min(W, H * 0.75),
        k = w / 0.75;
      g.drawImage(src, (W - w) / 2, (H - k) / 2, w, k, 0, 0, 330, 440);
    };
    const snap = h("button", {
      class: "shutter",
      "aria-label": "Take photo",
      onclick: () => {
        this.view();
        audio.play("soft", 0.8);
        const s = v.toDataURL("image/jpeg", 0.86);
        this.show("share", s);
      },
    });
    return [
      h(
        "header",
        {},
        h("button", { "aria-label": "Back", onclick: () => this.show("home") }, ic("back")),
        h("strong", {}, "Camera"),
        h("button", { "aria-label": "Switch camera", onclick: () => this.show("camera", !self) }, ic("swap")),
      ),
      v,
      h("div", { class: "shut" }, snap),
      h("small", { class: "pad" }, "Move the mouse outside the phone to aim."),
    ];
  }
  a_share(src) {
    const T = ["Chitwan, you beauty.", "No filter. No fear.", "Bharatpur things."],
      inp = h("input", { value: any(T), "aria-label": "Caption", maxlength: 90 }),
      post = () => {
        const c = [any(["asmita: love this", "nisha: who took this?!", "bikash: my turn next", "puja: goals"])];
        this.mine.unshift({
          src,
          t: inp.value || any(T),
          n: 20 + ((Math.random() * 300) | 0) + this.known.length * 9,
          c,
        });
        if (this.mine.length > 12) this.mine.pop();
        this.fol += 1 + ((Math.random() * 6) | 0);
        this.show("tasbir");
      };
    return [
      this.bar("New post", null, "camera"),
      h("img", { class: "shot", src, alt: "Your photo" }),
      h(
        "div",
        { class: "pad" },
        inp,
        h("button", { class: "main", onclick: post }, "Post to Tasbir"),
        h("a", { class: "main alt", href: src, download: "chitwan-photo.jpg" }, "Save the picture"),
      ),
    ];
  }
  a_khoj(q = "") {
    const inp = h("input", {
        value: q,
        placeholder: "Search Khoj",
        "aria-label": "Search Khoj",
        onkeydown: (e) => {
          if (e.key === "Enter" && !e.isComposing) this.show("khoj", inp.value.trim());
        },
      }),
      t = q.toLowerCase(),
      out = [];
    if (q) {
      const w = Object.keys(WIKI).filter((k) => t.includes(k) || WIKI[k][0].toLowerCase().includes(t));
      out.push(
        ...w.map((k) =>
          h(
            "button",
            { class: "vid", onclick: () => this.show("page", ...WIKI[k]) },
            h(
              "span",
              {},
              h("small", {}, "khojpedia.np"),
              h("b", {}, WIKI[k][0]),
              h("small", {}, WIKI[k][1].slice(0, 70) + "…"),
            ),
          ),
        ),
      );
      const n = NEWS.filter((x) => x[0].toLowerCase().includes(t));
      out.push(...n.map((x) => this.news(x)));
      const P = searchPlaces(this.g.ui.spots(), q, this.g.p, 6);
      out.push(
        ...P.map((s) =>
          h(
            "button",
            {
              class: "vid",
              onclick: () => {
                this.g.ui.setWay([s[1], s[2]], s[0]);
                this.close();
                this.g.ui.toast(`Route set to ${s[0]}.`);
              },
            },
            h(
              "span",
              {},
              h("small", {}, "Map result. Tap for directions"),
              h("b", {}, s[0]),
              h("small", {}, `${s[3]} · ${(hyp(s[1] - this.g.p.x, s[2] - this.g.p.z) / 1000).toFixed(1)} km`),
            ),
          ),
        ),
      );
      if (!out.length)
        out.push(
          h("p", { class: "pad" }, `Khoj found nothing for “${q}”. Try rhino, momo, Sauraha or the name of a shop.`),
        );
    } else out.push(h("p", { class: "pad" }, h("b", {}, "Chitwan Khabar, today")), ...NEWS.map((x) => this.news(x)));
    return [this.bar("Khoj"), h("div", { class: "pad" }, inp), ...out];
  }
  news(x) {
    return h(
      "button",
      { class: "vid", onclick: () => this.show("page", ...x) },
      h("img", { src: pic(x[2]), alt: "" }),
      h("span", {}, h("b", {}, x[0]), h("small", {}, "chitwankhabar.np")),
    );
  }
  a_page(t, b, im) {
    return [
      this.bar("Khoj", null, "khoj"),
      h("img", { class: "shot", src: pic(im), alt: "" }),
      h("div", { class: "pad" }, h("h3", {}, t), h("p", {}, b)),
    ];
  }
  a_pay() {
    const p = this.g.p,
      L = this.g.ui.ledger || [];
    return [
      this.bar("Sajilo Pay"),
      h("div", { class: "bal" }, h("small", {}, "Balance"), h("b", {}, rs(p.money))),
      h("p", { class: "pad" }, h("b", {}, "Recent")),
      L.length
        ? L.slice(-12)
            .reverse()
            .map(([n, w]) =>
              h(
                "div",
                { class: "led" },
                h("span", {}, w || (n > 0 ? "Received" : "Paid")),
                h("b", { class: n < 0 ? "neg" : "" }, `${n < 0 ? "−" : "+"} ${rs(Math.abs(n))}`),
              ),
            )
        : h("p", { class: "pad" }, "Nothing yet. Jobs pay into this account."),
    ];
  }
  // everything that earns money: the tasks of the day, passengers and all jobs
  a_work() {
    const g = this.g,
      { today, rides, ms, ui } = g,
      job = (d) => {
        const best = ms.best[d.id]?.t,
          km = hyp(d.at[0] - g.p.x, d.at[1] - g.p.z) / 1000;
        return h(
          "button",
          {
            class: "vid",
            onclick: () => {
              ui.setWay([...d.at], d.n);
              this.close();
              ui.toast(`${d.n} is marked. Step into the orange ring to start.`);
            },
          },
          h(
            "span",
            {},
            h("b", {}, `${ms.done.has(d.id) ? "✓ " : ""}${d.n}`),
            h("small", {}, d.d),
            h("small", {}, `${rs(d.pay)} · ${km.toFixed(1)} km${best ? ` · best ${Math.round(best)} s` : ""}`),
          ),
        );
      },
      far = (d) => hyp(d.at[0] - g.p.x, d.at[1] - g.p.z) + (ms.done.has(d.id) ? 1e6 : 0);
    return [
      this.bar("Kaam"),
      h("p", { class: "pad" }, h("b", {}, "Today")),
      ...today.list.map((t) => {
        const [text, goal] = TASKS[t.id];
        return h(
          "div",
          { class: "led" },
          h("span", {}, `${today.done(t) ? "✓ " : ""}${text}`),
          h("b", {}, today.done(t) ? "Done" : goal > 99 ? `${Math.floor((t.n / goal) * 100)}%` : `${t.n}/${goal}`),
        );
      }),
      h("p", { class: "pad" }, `${rs(3000)} for each, and ${rs(10000)} more for all three.`),
      h("p", { class: "pad" }, h("b", {}, "Passengers")),
      h(
        "p",
        { class: "pad" },
        "Each ride pays more than the last. Take the money when you like: an accident or a late arrival, and the pot is gone.",
      ),
      h(
        "div",
        { class: "pad" },
        h(
          "button",
          {
            class: "main",
            onclick: () => {
              this.close();
              rides.on ? rides.cash() : rides.start();
            },
          },
          rides.on ? `Stop driving${rides.pot ? `, take ${rs(rides.pot)}` : ""}` : "Drive passengers",
        ),
      ),
      h("p", { class: "pad" }, h("b", {}, `Jobs, ${ms.done.size} of ${ms.defs.length} passed`)),
      ...[...ms.defs].sort((a, b) => far(a) - far(b)).map(job),
    ];
  }
  a_taxi() {
    const g = this.g,
      u = g.ui,
      go = (n, x, z) => {
        u.setWay([x, z], n);
        const f = u.fare();
        return h(
          "button",
          {
            class: "vid",
            onclick: () => {
              u.setWay([x, z], n);
              this.close();
              u.ride();
            },
          },
          h("span", {}, h("b", {}, n), h("small", {}, `${u.km([x, z]).toFixed(1)} km · ${rs(f)}`)),
        );
      },
      old = u.way,
      on = u.wayName,
      L = [
        ...(u.way ? [[u.wayName || "Your marker", ...u.way]] : []),
        ...(g.w.home ? [["Home", ...g.w.home.at(5.4, 20)]] : []),
        ...LANDMARKS.filter((l) => /River Park|^Lions Chowk|^Sauraha$|Hakim|Tandi|Pokhara Bus/.test(l[0])).map((l) => [
          l[0],
          l[1],
          l[2],
        ]),
      ],
      B = L.map((l) => go(...l));
    u.setWay(old, on);
    return [this.bar("Tuk Tuk"), h("p", { class: "pad" }, "A driver is two minutes away. Where to?"), ...B];
  }
  a_radio() {
    const inCar = audio.inCar?.();
    return [
      this.bar("Radio"),
      h(
        "p",
        { class: "pad" },
        inCar ? "Now playing inside your vehicle." : "Pick a preset station. Plays inside cars and jeeps.",
      ),
      ...audio.stations.map((s, i) =>
        h(
          "button",
          {
            class: "vid" + (audio.tuned() === i ? " sel" : ""),
            onclick: () => {
              audio.tuneTo(i);
              this.show("radio");
            },
          },
          h("i", { class: "face letter" }, ic("note")),
          h("span", {}, h("b", {}, s.n), h("small", {}, s.d || "On air")),
        ),
      ),
      h(
        "button",
        {
          class: "vid",
          onclick: () => {
            audio.tuneTo(-1);
            this.show("radio");
          },
        },
        h("span", {}, h("b", {}, "Off")),
      ),
    ];
  }
  a_swap() {
    const o = this.pal(),
      b = this.g.stars() || this.g.p.mode !== "foot" || this.g.p.mount || this.g.ms?.cur || this.g.places.room;
    return [
      this.bar("Switch"),
      h("img", { class: "shot", src: pic(PEOPLE[o][2]), alt: "" }),
      h(
        "div",
        { class: "pad" },
        h("h3", {}, `Play as ${PEOPLE[o][1]}`),
        h(
          "p",
          {},
          b
            ? "You can switch when you are on foot, outside, with no job running and no police after you."
            : "Same town, same money, their own clothes and voice.",
        ),
        h(
          "button",
          {
            class: "main",
            disabled: !!b,
            onclick: () => {
              this.close();
              this.g.swap(o);
            },
          },
          `Switch to ${PEOPLE[o][1]}`,
        ),
      ),
    ];
  }
}
