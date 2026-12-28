// More jobs: the poachers' convoy with the scoped rifle, and eight quiet ones about places.
import { audio } from "../audio/audio.js";
import { clamp, hyp } from "../world/world.js";

export const MORE = (g, w, L) => {
  const near = (x, z, r) => () => hyp(g.p.x - x, g.p.z - z) < r,
    still = (x, z, r, T) => {
      let t = 0;
      return {
        need: (dt) => (t = hyp(g.p.x - x, g.p.z - z) < r && g.p.sp < 0.4 ? t + dt : 0) > T,
        prog: () => clamp(t / T, 0, 1),
      };
    };
  const convoy = {
    id: "convoy",
    n: "The Convoy",
    at: [7700, 9200],
    pay: 95000,
    d: "Three trucks of poached timber and skins drive from Tandi to the river tonight. The rangers lend you a rifle with a scope.",
    run: function* (m) {
      const p = g.p,
        P = w.route(8300, 7376, 6494, 12148),
        D = [0];
      for (let i = 2; i < P.length; i += 2) D.push(D[D.length - 1] + hyp(P[i] - P[i - 2], P[i + 1] - P[i - 1]));
      const at = (d) => {
        let i = 1;
        while (i < D.length - 1 && D[i] < d) i++;
        const f = clamp((d - D[i - 1]) / (D[i] - D[i - 1] || 1), 0, 1),
          a = i * 2;
        return {
          x: P[a - 2] + (P[a] - P[a - 2]) * f,
          z: P[a - 1] + (P[a + 1] - P[a - 1]) * f,
          i,
          dx: (P[a] - P[a - 2]) / (D[i] - D[i - 1] || 1),
          dz: (P[a + 1] - P[a - 1]) / (D[i] - D[i - 1] || 1),
        };
      };
      // the lookout: the place from which most of the road can really be seen
      const see = (x, z, q) => {
        const y0 = w.height(x, z) + 1.6,
          y1 = w.height(q.x, q.z) + 1,
          l = hyp(q.x - x, q.z - z),
          n = Math.ceil(l / 2.5);
        for (let i = 2; i < n; i++) {
          const f = i / n,
            X = x + (q.x - x) * f,
            Z = z + (q.z - z) * f,
            y = y0 + (y1 - y0) * f;
          if (w.solidAt(X, y, Z) || w.height(X, Z) > y - 0.2) return 0;
          for (const t of w.forest(Math.floor(X / 32), Math.floor(Z / 32))) if (hyp(t.x - X, t.z - Z) < 1.4) return 0;
        }
        return 1;
      };
      let best = D[D.length - 1] * 0.5,
        spot = null,
        bs = -1;
      for (let d = 520; d < D[D.length - 1] - 700; d += 45) {
        const q = at(d);
        if (hyp(q.x - p.x, q.z - p.z) > 850) continue;
        for (const r of [115, 85, 60])
          for (const s of [1, -1]) {
            const x = q.x - q.dz * r * s,
              z = q.z + q.dx * r * s;
            if (w.near(x, z).length || w.waterLevel(x, z) > w.height(x, z)) continue;
            let n = 0;
            for (let e = -120; e <= 75; e += 15) n += see(x, z, at(d + e));
            n += r / 60 - hyp(x - p.x, z - p.z) / 900;
            if (n > bs) {
              bs = n;
              best = d;
              spot = [x, z];
            }
          }
      }
      if (!spot) {
        const q = at(best);
        spot = [q.x + q.dz * 30, q.z - q.dx * 30];
      }
      p.rifle = 1;
      p.rounds = Math.max(p.rounds || 0, 24);
      p.weapon = 4;
      g.licence = 1;
      const T = [],
        F = [];
      m.clean = () => {
        g.licence = 0;
        for (const v of T) {
          v.path_ = null;
          v.pace = 0;
          v.ttl = 20;
          if (v.quest) v.quest = 0;
        }
        for (const o of F) {
          o.foe = o.quest = o.hunt = 0;
          o.fear = 9;
        }
      };
      yield { t: "Go to the lookout beside the road", at: spot, r: 7, need: () => p.mode === "foot" };
      const s0 = Math.max(30, best - 330),
        left = () => T.filter((v) => !v.out && !v.dead).length * 2 + F.filter((o) => !o.dead && !(o.sleep > 0)).length;
      for (let k = 0; k < 3; k++) {
        const a = at(s0 - k * 24),
          v = g.addVehicle("truck", a.x, a.z, Math.atan2(a.dx, a.dz), "driver");
        Object.assign(v, { path_: P, pi: a.i * 2, pace: 10.5, keep: 1, quest: 1 });
        T.push(v);
      }
      g.ui.toast(
        "Right mouse: scope. Wheel: zoom. Tyres and engine stop a truck. At 200 m the bullet drops about 18 cm.",
      );
      let lost = 0;
      yield {
        get t() {
          return `Stop the convoy · hostiles ${left()}`;
        },
        need: () => {
          for (const v of T) {
            if (v.dead && !v.out) {
              v.out = 1;
              continue;
            }
            if (!v.out && v.pace < 3.2 && Math.abs(v.v) < 3.4) {
              v.out = 1;
              v.path_ = null;
              v.pace = 0;
              v.drv = null;
              if (v.dm) {
                v.m.remove(v.dm);
                v.dm = null;
              }
              for (const s of [1, -1]) {
                const o = g.addPed(
                  v.x + Math.cos(v.yaw) * 2 * s,
                  v.z - Math.sin(v.yaw) * 2 * s,
                  1,
                  ["m_jacket", "m_check", "m_tank", "m_young"][F.length & 3],
                );
                Object.assign(o, { foe: 1, quest: 1, hunt: 420, hp: 62 });
                F.push(o);
              }
            } else if (!v.out && v.pi >= P.length - 4) lost = 1;
          }
          return T.every((v) => v.out) && left() === 0;
        },
        prog: () => 1 - left() / 6,
        fail: () => lost && "A truck reached the river.",
      };
      g.ui.toast("The rangers let you keep the rifle. Key 5.");
    },
  };
  return [
    convoy,
    {
      id: "museum",
      n: "The Tharu Rooms",
      at: [7827, 11874],
      pay: 18000,
      d: "Visit the Tharu Cultural Museum in Sauraha and see how people lived here before the park.",
      run: function* () {
        yield {
          t: "Go to the Tharu Cultural Museum and look around on foot",
          at: [7827, 11874],
          r: 24,
          ...still(7827, 11874, 24, 3),
        };
      },
    },
    {
      id: "tower",
      n: "Watchtower at Dusk",
      at: [6494, 12300],
      pay: 22000,
      d: "The grassland is best in the last light. Be at the Sauraha watchtower when the sun goes.",
      run: function* () {
        yield {
          t: "Be at the watchtower between 4:30 and 6:30 pm",
          at: [6324, 13950],
          r: 24,
          need: () => g.time > 16.5 && g.time < 18.5 && near(6324, 13950, 24)(),
        };
      },
    },
    {
      id: "temple",
      n: "Bells at Harihar",
      at: [-160, -1240],
      pay: 12000,
      d: "Harihar Temple sits by the Narayani. Go there, stand still, and listen.",
      run: function* () {
        const S = still(-141, -1289, 16, 6);
        yield { t: "Stand still at Harihar Temple", at: [-141, -1289], r: 16, ...S };
        audio.play("coin");
      },
    },
    {
      id: "sunset",
      n: "Rapti Golden Hour",
      at: [6520, 12080],
      pay: 16000,
      d: "Be on the Sauraha riverbank while the sun is low. The Rapti turns copper.",
      run: function* () {
        yield {
          t: "Be on the riverbank between 4 and 5:40 pm",
          at: [6494, 12148],
          r: 28,
          need: () => g.time > 16 && g.time < 17.7 && near(6494, 12148, 30)(),
        };
      },
    },
    {
      id: "tandi",
      n: "Tandi Market Run",
      at: [1150, 2100],
      pay: 26000,
      d: "Fresh ginger from Ratnanagar Tandi, the market town on the highway. Ride there and bring it home.",
      run: function* () {
        yield { t: "Buy ginger in Tandi bazaar", at: [8300, 7376], r: 30, slow: 1 };
        g.ui.toast("Ten kilos of ginger. The whole bike smells of tea.");
        const H = g.home.at(1.5, 7);
        yield { t: "Bring it to your front door", at: [H.x, H.z], r: 9 };
      },
    },
    {
      id: "parkdawn",
      n: "Park Gate at Dawn",
      at: [6470, 12500],
      pay: 24000,
      d: "The park gate is quietest at first light. Be there before the jeeps.",
      run: function* () {
        yield {
          t: "Be at the park gate between 5:45 and 7:30 am",
          at: [6392, 12700],
          r: 22,
          need: () => g.time > 5.75 && g.time < 7.5 && near(6392, 12700, 24)(),
        };
      },
    },
    {
      id: "breed",
      n: "The Breeding Centre",
      at: [3560, 11780],
      pay: 20000,
      d: "Elephants and their calves live west of Sauraha. Visit without frightening them.",
      run: function* () {
        yield {
          t: "Walk up slowly to the elephants",
          at: [3414, 11826],
          r: 28,
          need: () => g.p.mode === "foot" && near(3414, 11826, 28)() && g.p.sp < 4,
        };
      },
    },
    {
      id: "bridgewalk",
      n: "Look Back at Narayanghat",
      at: [-470, -1010],
      pay: 14000,
      d: "Walk out on the 1981 bridge, stop over the water and look back at the town.",
      run: function* () {
        yield {
          t: "Walk out onto the Narayani bridge",
          at: [-560, -1105],
          r: 18,
          need: () => g.p.mode === "foot" && near(-560, -1105, 20)(),
        };
        yield {
          t: "Turn round and look back at the town",
          need: () =>
            Math.sin(g.camYaw) * (g.p.x + 440) + Math.cos(g.camYaw) * (g.p.z + 940) >
            0.7 * hyp(g.p.x + 440, g.p.z + 940),
        };
      },
    },
  ];
};
