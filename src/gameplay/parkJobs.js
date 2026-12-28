// Jobs in the national park and on the river.

import { audio } from "../audio/audio.js";
import { P, R } from "./nationalPark.js";
import { TAU, hyp, lerp } from "../world/world.js";

// ---------- jobs ----------
export const JOBS = (g, w, m0) => {
  const see = (k) =>
    g.animals.filter((a) => a.on && !a.dead && a.k === k && g.dist(a) < 62 && !g.w.buildingAt(a.x, a.z));
  return [
    {
      id: "census",
      n: "The Rhino Count",
      at: [6404, 12688],
      raw: 1,
      pay: 60000,
      d: "The park counts its rhinos and is short of hands. Find six, up close, and stay in one piece.",
      run: function* () {
        const S = new Set();
        yield {
          t: "Find 6 different rhinos within 60 m. Try the grassland across the Rapti",
          need: () => {
            for (const a of see("rhino"))
              if (!S.has(a)) {
                S.add(a);
                g.ui.toast(`Rhino ${S.size} of 6 counted.`);
                audio.play("coin");
              }
            return S.size > 5;
          },
          prog: () => S.size / 6,
        };
      },
    },
    {
      id: "safari",
      n: "Jeep Safari",
      at: [6482, 12210],
      raw: 1,
      pay: 55000,
      d: "Four tourists, one open jeep. They want rhino, deer and something with teeth.",
      run: function* () {
        yield { t: "Get in a safari jeep", need: () => g.p.veh?.k === "gypsy" };
        const v = g.p.veh,
          S = new Set(),
          F = () => (v.dead || v.sunk) && "The jeep is wrecked.";
        yield {
          t: "Show them 3 kinds of wild animal within 60 m",
          need: () => {
            for (const a of g.animals)
              if (a.on && !a.dead && a.s.wild && g.dist(a) < 60 && !S.has(a.k)) {
                S.add(a.k);
                g.ui.toast(`“Look, a ${a.s.n}!”`);
                audio.play("coin");
              }
            return S.size > 2;
          },
          prog: () => S.size / 3,
          fail: F,
        };
        yield { t: "Drive them back to Sauraha", at: P["Sauraha"], r: 22, need: () => g.p.veh === v, fail: F, slow: 1 };
      },
    },
    {
      id: "pug",
      n: "Pugmarks",
      at: [3580, 12423],
      raw: 1,
      pay: 70000,
      d: "Fresh tiger tracks behind the elephant stables. Follow them on foot and see who made them.",
      run: function* (m) {
        const T = [];
        let x = g.p.x,
          z = g.p.z,
          a = R() * TAU;
        for (let i = 0; i < 4; i++) {
          for (let k = 0; k < 40; k++) {
            const b = a + (R() - 0.5) * (1 + k * 0.12),
              X = x + Math.sin(b) * 85,
              Z = z + Math.cos(b) * 85;
            if (w.isWild(X, Z) && !w.isRiver(X, Z)) {
              x = X;
              z = Z;
              a = b;
              break;
            }
          }
          T.push([x, z]);
        }
        for (let i = 0; i < 4; i++) {
          yield {
            t: `Follow the tracks (${i + 1} of 4). On foot, quietly`,
            at: T[i],
            r: 9,
            need: () => g.p.mode === "foot" && !g.p.mount,
          };
          audio.play("coin");
        }
        const c = g.addAnimal("tiger", x + Math.sin(a) * 45, z + Math.cos(a) * 45);
        c.quest = 1;
        c.calm = 8;
        m.clean = () => {
          c.quest = 0;
        };
        let s = 0;
        yield {
          t: "There! Keep it in sight for 8 seconds, then leave it be",
          get at() {
            return [c.x, c.z];
          },
          r: 999,
          need: (dt) => (s += g.dist(c) < 60 ? dt : 0) > 8,
          prog: () => s / 8,
          fail: () => c.dead && "The tiger died.",
        };
      },
    },
    {
      id: "canoe",
      n: "Down the Rapti",
      at: [6400, 12770],
      raw: 1,
      pay: 40000,
      d: "A dugout canoe, a quiet river, and crocodiles that are not logs.",
      run: function* () {
        yield { t: "Get in a canoe at the riverbank", need: () => g.p.veh?.k === "canoe" };
        const v = g.p.veh;
        let d = 0,
          x = v.x,
          z = v.z;
        yield {
          t: "Drift and paddle 400 m down the river",
          need: () => {
            d += Math.min(3, hyp(v.x - x, v.z - z));
            x = v.x;
            z = v.z;
            return d > 400;
          },
          prog: () => d / 400,
          fail: () => g.p.veh !== v && "You left the canoe.",
        };
      },
    },
    {
      id: "slalom",
      n: "Narayani Slalom",
      at: [-383, -1296],
      raw: 1,
      pay: 45000,
      d: "Eight gates on the Narayani, one jet ski, and the clock. Keep the throttle on or it will not turn.",
      run: function* () {
        yield { t: "Get on a jet ski at the jetty", need: () => g.p.veh?.k === "jetski" };
        const v = g.p.veh,
          C = [];
        let x = v.x,
          z = v.z;
        for (let i = 0; i < 8; i++) {
          let b = null;
          for (let r = 105; r > 40 && !b; r -= 10)
            for (let q = 0; q < 24; q++) {
              const f = w.flow(x, z),
                a = Math.atan2(f[0], f[1]) + (q % 2 ? 1 : -1) * (q >> 1) * 0.13 + (i % 2 ? 0.3 : -0.3),
                X = x + Math.sin(a) * r,
                Z = z + Math.cos(a) * r,
                D = (A, B) => w.waterLevel(A, B) - w.height(A, B);
              if (
                D(X, Z) > 1 &&
                D(X + 14, Z) > 0.6 &&
                D(X - 14, Z) > 0.6 &&
                D(X, Z + 14) > 0.6 &&
                D((x + X) / 2, (z + Z) / 2) > 0.6 &&
                w.zone(X, Z) === "chitwan" &&
                w.zone(X + (X - x) * 0.2, Z + (Z - z) * 0.2) === "chitwan"
              ) {
                b = [X, Z];
                break;
              }
            }
          if (!b) break;
          C.push(b);
          x = b[0];
          z = b[1];
        }
        for (let i = 0; i < C.length; i++) {
          yield {
            t: `Gate ${i + 1} of ${C.length}`,
            at: C[i],
            r: 10,
            add: i ? 11 : 26,
            need: () => g.p.veh === v,
            fail: () => g.p.veh !== v && "You came off the jet ski.",
          };
          audio.play("coin");
        }
      },
    },
    {
      id: "rescue",
      n: "Swept Away",
      at: [-388, -1292],
      raw: 1,
      pay: 50000,
      d: "Two swimmers were caught by the current below the bridge. Take a boat, now. Let go of W near them and the boat slows itself.",
      run: function* (m) {
        const F = [];
        let x = -700,
          z = -1150,
          B = null;
        for (let i = 0; i < 2; i++) {
          let X = x - i * 95,
            Z = z + i * 45;
          out: for (let r = 0; r < 160; r += 8)
            for (let a = 0; a < 16; a++) {
              const A = X + Math.cos(a * 0.39) * r,
                C = Z + Math.sin(a * 0.39) * r,
                dp = (q, s) => w.waterLevel(A + q, C + s) - w.height(A + q, C + s);
              if (Math.min(dp(0, 0), dp(9, 0), dp(-9, 0), dp(0, 9), dp(0, -9)) > 1.3 && w.zone(A, C) === "chitwan") {
                X = A;
                Z = C;
                break out;
              }
            }
          const o = g.addPed(X, Z, 1);
          Object.assign(o, { quest: 1, stay: 1, swim: 1, y: w.waterLevel(X, Z) - 1.25 });
          F.push(o);
        }
        m.clean = () => {
          g.soft = 0;
          g.ashore(B);
          for (const o of F) {
            o.quest = 0;
            o.stay = 0;
            o.ttl = 0;
          }
        };
        yield { t: "Take a jet ski or a motorboat", need: () => g.p.veh?.s.boat };
        for (let i = 0; i < 2; i++) {
          const o = F[i];
          let k = 0;
          const sp = () => hyp(g.p.veh.vx || 0, g.p.veh.vz || 0);
          yield {
            t: `Reach swimmer ${i + 1} of 2 and stop beside them (let go of W, Space brakes)`,
            get at() {
              return [o.x, o.z];
            },
            r: 6.5,
            time: 150,
            need: (dt) => {
              const v = g.p.veh,
                d = v ? g.dist(o) : 99;
              g.soft = d < 45;
              return v?.s.boat && d < 6.5 && sp() < 1.8;
            },
          };
          const v = (B = g.p.veh),
            x0 = o.x,
            z0 = o.z;
          yield {
            t: "Hold still, they are climbing on",
            need: (dt) => {
              k += dt / 1.8;
              const s = Math.sign((x0 - v.x) * Math.cos(v.yaw) - (z0 - v.z) * Math.sin(v.yaw)) || 1,
                e = Math.min(1, k);
              o.x = lerp(x0, v.x + Math.cos(v.yaw) * s * 0.95 - Math.sin(v.yaw) * 0.9, e);
              o.z = lerp(z0, v.z - Math.sin(v.yaw) * s * 0.95 - Math.cos(v.yaw) * 0.9, e);
              o.m.rotation.y = Math.atan2(v.x - o.x, v.z - o.z);
              return k >= 1;
            },
          };
          g.board(v, o);
          g.soft = 0;
          o.shoutT = g.talk.shT = -9;
          g.talk.shout(o, "hold");
        }
        yield {
          t: "Bring them back to the jetty, gently",
          at: [-412, -1306],
          r: 15,
          need: () => {
            const v = g.p.veh;
            return v === B && hyp(v.vx, v.vz) < 2.5;
          },
        };
        g.ashore(B);
        g.soft = 0;
        F.forEach((o, i) => {
          o.x = -404 + i * 1.6;
          o.z = -1303.3 + i * 0.35;
          o.y = w.surface(o.x, o.z, 1e4);
          o.swim = 0;
          o.gone = 0;
          o.m.visible = true;
          o.m.rotation.y = Math.atan2(g.p.x - o.x, g.p.z - o.z);
        });
        F[0].shoutT = g.talk.shT = -9;
        g.talk.shout(F[0], "saved");
        m.clean = () => {
          for (const o of F) {
            o.quest = 0;
            o.ttl = 25;
          }
        };
      },
    },
    {
      id: "snare",
      n: "Night Patrol",
      at: [7837, 12764],
      raw: 1,
      pay: 80000,
      d: "The army found wire snares in the forest. Cut them before a rhino walks in. Watch for the men who set them.",
      run: function* (m) {
        const c = [g.p.x, g.p.z],
          S = [];
        for (let i = 0; i < 4; i++)
          for (let k = 0; k < 60; k++) {
            const a = i * 1.57 + R(),
              r = 120 + R() * 90,
              X = c[0] + Math.cos(a) * r,
              Z = c[1] + Math.sin(a) * r;
            if (w.isWild(X, Z) && !w.buildingAt(X, Z)) {
              S.push([X, Z]);
              break;
            }
          }
        for (let i = 0; i < S.length; i++) {
          yield { t: `Cut snare ${i + 1} of ${S.length}`, at: S[i], r: 5, need: () => g.p.mode === "foot" };
          audio.play("slash", 0.5);
          if (i === 1) {
            const F = [];
            for (let k = 0; k < 3; k++) {
              const o = g.addPed(
                g.p.x + Math.cos(k * 2.1) * 24,
                g.p.z + Math.sin(k * 2.1) * 24,
                1,
                ["m_check", "m_jacket", "m_tank"][k],
              );
              Object.assign(o, { foe: 1, quest: 1, hp: 62 });
              F.push(o);
            }
            m.clean = () => {
              for (const o of F) {
                o.foe = 0;
                o.quest = 0;
                o.fear = 9;
              }
            };
            g.ui.toast("Voices in the dark. They saw your light.");
            yield {
              t: "Stop the poachers",
              need: () => F.every((o) => o.dead || o.sleep > 0),
              prog: () => F.filter((o) => o.dead || o.sleep > 0).length / 3,
            };
          }
        }
      },
    },
    {
      id: "veg",
      n: "The Vegetable Run",
      at: [700, -2120],
      pay: 60000,
      d: "Fresh vegetables from the Narayanghat market for the hotels in Sauraha. The other truck has already left.",
      run: function* () {
        yield { t: "Get a vehicle", need: () => g.p.mode === "veh" };
        const v = g.p.veh,
          T = P["Sauraha"],
          q = w.nearestRoad(T[0], T[1], 4, 4);
        yield {
          t: "Drive to Sauraha",
          at: [q?.x ?? T[0], q?.z ?? T[1]],
          r: 40,
          time: 1100,
          need: () => g.p.mode === "veh",
          fail: () => v.dead && "The load is burning.",
        };
      },
    },
    {
      id: "medicine",
      n: "Snake Bite",
      at: [6512, 12080],
      raw: 1,
      pay: 50000,
      d: "A mahout was bitten at the elephant breeding centre. Take the medicine from Sauraha, and hurry.",
      run: function* () {
        yield { t: "Get a vehicle", need: () => g.p.mode === "veh" };
        const T = P["Elephant Breeding Centre"];
        yield { t: "Take it to the elephant breeding centre", at: [T[0], T[1]], r: 60, time: 330 };
      },
    },
    {
      id: "bath",
      n: "Elephant Bath",
      at: [3440, 11850],
      raw: 1,
      pay: 30000,
      d: "She has worked all day. Take her down to the river.",
      run: function* () {
        let a;
        yield { t: "Climb on an elephant (E)", need: () => (a = g.p.mount)?.k === "elephant" };
        let s = 0;
        yield {
          t: "Ride into the river and splash for 10 seconds",
          need: (dt) => {
            const d = w.waterLevel(a.x, a.z) - w.height(a.x, a.z);
            if (d > 0.5 && g.p.mount === a) {
              s += dt;
              if (R() < dt * 6)
                g.puff(a.x + (R() - 0.5) * 3, a.y + 1.6, a.z + (R() - 0.5) * 3, [0.85, 0.92, 0.96], 4, {
                  v: 3,
                  s: 0.16,
                  L: 0.6,
                  g: 7,
                });
              if (R() < dt * 0.3) audio.play("elephant", 0.6);
            }
            return s > 10;
          },
          prog: () => s / 10,
          fail: () => a.dead && "The elephant died.",
        };
      },
    },
  ];
};
