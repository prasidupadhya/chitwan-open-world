// How people walk and run, against published gait figures: cadence, stride, foot sliding, joint ranges, joint snapping,
// loop closure, pelvis against shoulders, a steady head, and the delay from shoulder to elbow to wrist.
import { expect, test } from "@playwright/test";

test("people walk and run like people", async ({ page: p }) => {
  /** One check with its measured value; the test goes on after a failed one. */
  const ok = (name, condition, value = "") =>
    expect.soft(Boolean(condition), `${name} ${typeof value === "string" ? value : JSON.stringify(value)}`).toBe(true);
  await p.route("**/empty", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await p.goto("/empty");
  const R = await p.evaluate(async () => {
    const THREE = await import("/@id/three"),
      F = await import("/src/people/bodies.js"),
      M = await import("/src/people/poses.js"),
      mo = { ...(await import("/src/people/motion.js")), ...(await import("/src/people/gestures.js")) };
    await F.loadFolk();
    await mo.loadClips(await (await fetch("/models/gestures.bin")).arrayBuffer());
    const D = 180 / Math.PI,
      V = () => new THREE.Vector3(),
      out = { gait: {}, limits: [] };
    const flex = (q) => {
        const a = 2 * Math.atan2(q.x, q.w) * D;
        return a > 180 ? a - 360 : a < -180 ? a + 360 : a;
      },
      E = new THREE.Euler(),
      yaw = (m) => {
        const v = new THREE.Vector3(0, 0, 1).transformDirection(m);
        return Math.atan2(v.x, v.z) * D;
      },
      pit = (m) => {
        const v = new THREE.Vector3(0, 0, 1).transformDirection(m);
        return -Math.asin(v.y) * D;
      },
      up = (m) => {
        const v = new THREE.Vector3(0, 1, 0).transformDirection(m);
        return Math.atan2(v.z, v.y) * D;
      };
    const phase = (s) => {
        let a = 0,
          c = 0;
        const m = s.reduce((x, y) => x + y) / s.length;
        s.forEach((v, i) => {
          a += (v - m) * Math.cos((i / s.length) * 2 * Math.PI);
          c += (v - m) * Math.sin((i / s.length) * 2 * Math.PI);
        });
        return Math.atan2(c, a) * D;
      },
      rng = (s) => [Math.min(...s), Math.max(...s)],
      wrap = (a) => ((a + 540) % 360) - 180;
    for (const who of ["s_red", "r_fleece"])
      for (const v of [0.8, 1.4, 2, 3.4, 5, 7.4, -1.4]) {
        const o = F.makeFolk(who),
          B = o.userData.B,
          N = 240,
          per = (2 * Math.PI) / mo.gait(v),
          dt = per / N,
          S = {};
        const put = (k, x) => (S[k] ||= []).push(x);
        mo.M.dt = 9;
        o.userData.idle = "calm";
        let last = null,
          prev = null,
          slip = 0,
          st = 0,
          sink = 0;
        const pt = V(),
          pts = [
            ["tL", -0.07],
            ["tL", 0.1],
            ["tR", -0.07],
            ["tR", 0.1],
          ];
        for (let i = -N; i < 0; i++) M.posePerson(o, "walk", (i / N) * 2 * Math.PI, v);
        for (let i = 0; i <= N; i++) {
          M.posePerson(o, "walk", (i / N) * 2 * Math.PI, v);
          o.position.z = v * dt * i;
          o.updateMatrixWorld(true);
          const f = pts.map(([k, w]) => {
            pt.set(0, -0.075, w).applyMatrix4(B[k].matrixWorld);
            return [pt.z, pt.y, pt.x];
          });
          let k = 0;
          f.forEach((a, j) => {
            if (a[1] < f[k][1]) k = j;
          });
          sink = Math.min(sink, f[k][1]);
          (S.foot ||= []).push(f.map((a) => [...a]).concat([[k]]));
          prev = last;
          last = f;
          if (i === N) break;
          const lowL = Math.min(f[0][1], f[1][1]);
          put("ground", lowL < 0.0125 ? 1 : 0);
          put("hipFlex", up(new THREE.Matrix4().multiplyMatrices(B.lL.matrixWorld, new THREE.Matrix4())) * -1);
          put("knee", flex(B.sL.quaternion));
          put("ankle", (E.setFromQuaternion(B.tL.quaternion, "XYZ"), -E.x * D));
          put("elbow", -flex(B.fL.quaternion));
          put("shoulder", up(B.aL.matrixWorld) * -1);
          put("wrist", (E.setFromQuaternion(B.gL.quaternion, "XYZ"), -E.x * D));
          put("pelvis", yaw(B.hip.matrixWorld));
          put("thorax", yaw(B.chest.matrixWorld));
          put("headYaw", yaw(B.head.matrixWorld));
          put("headPitch", pit(B.head.matrixWorld));
          put("lean", up(B.chest.matrixWorld));
          put("list", (E.setFromRotationMatrix(B.hip.matrixWorld, "YXZ"), E.z * D));
          put("bob", B.hip.position.y * o.scale.y * 100);
          put("toe", lowL * 100);
        }
        {
          const Q = S.foot,
            on = Q.map((f) => f[f[4][0]][1] < 0.0125);
          for (let i = 4; i < Q.length - 4; i++) {
            const k = Q[i][4][0];
            if (k !== Q[i - 1][4][0] || !on.slice(i - 4, i + 5).every(Boolean)) continue;
            slip += Math.hypot(Q[i][k][0] - Q[i - 1][k][0], Q[i][k][2] - Q[i - 1][k][2]);
            st++;
          }
          delete S.foot;
        }
        // snapping: the largest jump in angular speed between neighbouring frames of a 60 Hz film, in degrees per frame per frame
        const snap = {};
        for (const k of ["hipFlex", "knee", "ankle", "elbow", "shoulder", "thorax", "wrist"]) {
          const s = S[k],
            n = Math.max(1, Math.round(1 / 60 / dt));
          let m = 0,
            at = 0;
          for (let i = 0; i < N; i++) {
            const a = s[i],
              q = s[(i + n) % N],
              c = s[(i + 2 * n) % N],
              x = Math.abs(c - 2 * q + a);
            if (x > m) {
              m = x;
              at = ((i + n) % N) / N;
            }
          }
          snap[k] = +m.toFixed(1);
          (S.at ||= {})[k] = +at.toFixed(2);
        }
        const L_ = Object.fromEntries(
            ["hipFlex", "knee", "ankle", "elbow", "thorax"].map((k) => [
              k,
              +Math.abs(S[k][0] - (2 * S[k][N - 1] - S[k][N - 2])).toFixed(2),
            ]),
          ),
          loop = Math.max(
            ...["hipFlex", "knee", "elbow", "thorax"].map((k) => Math.abs(S[k][0] - (2 * S[k][N - 1] - S[k][N - 2]))),
          ),
          r = {};
        for (const k in S) if (k !== "ground" && k !== "at") r[k] = rng(S[k]).map((x) => +x.toFixed(1));
        const sw = S.toe.map((t, i) => (S.ground[i] ? 99 : t));
        out.gait[who + " " + v] = {
          cadence: Math.round((60 / per) * 2),
          stride: +(Math.abs(v) * per).toFixed(2),
          duty: +(S.ground.reduce((a, c) => a + c) / N).toFixed(2),
          slipPct: +((slip / (Math.abs(v) * dt * Math.max(1, st))) * 100).toFixed(1),
          slipCm: +((slip / 2) * 100).toFixed(1),
          sinkCm: +(sink * 100).toFixed(1),
          ...r,
          snap,
          at: S.at,
          loop: +loop.toFixed(2),
          L_,
          counter: Math.round(Math.abs(wrap(phase(S.thorax) - phase(S.pelvis)))),
          lagElbow: Math.round(wrap(phase(S.elbow) - phase(S.shoulder))),
          lagWrist: Math.round(wrap(phase(S.wrist) - phase(S.elbow))),
        };
      }
    // joint limits in every pose the game uses, in degrees: hinge joints may only bend one way
    const L = { sL: [-3, 145], sR: [-3, 145], fL: [-3, 148], fR: [-3, 148] },
      poses = [
        ["idle", 0, {}],
        ["idle", 0, { fight: 1 }],
        ["drive", 0, { steer: 1 }],
        ["drive", 0, { steer: -1 }],
        ["sit", 0, {}],
        ["swim", 2, {}],
        ["swim", 0, {}],
        ["swim", 0, { call4help: 1 }],
        ["climb", 0, {}],
        ["ride", 0, {}],
        ["idle", 0, { call: 1 }],
        ["idle", 0, { aim: 1, hold: 3 }],
        ["walk", 3.4, { aim: 1, hold: 3 }],
        ["walk", 1.4, { hold: 1 }],
        ["idle", 0, { carry: 1 }],
        ["idle", 0, { lens: 1 }],
        ...["fist", "blade"].flatMap((k) => [0, 1, 2, 3, 4].map((n) => ["idle", 0, { atk: { k, n, u: 0 } }])),
        ...[
          "talk",
          "listen",
          "fold",
          "calm",
          "shake",
          "wave",
          "clap",
          "cheer",
          "dance",
          "dance2",
          "pushup",
          "salute",
          "sittalk",
          "sit",
        ].map((k) => ["idle", 0, { clip: k, ct: 0 }]),
      ];
    for (const [st, sp, x] of poses) {
      const o = F.makeFolk("s_red"),
        B = o.userData.B;
      mo.M.dt = 9;
      for (let i = 0; i < 60; i++) {
        if (x.atk) x.atk.u = i / 60;
        if (x.clip) x.ct = (i / 60) * mo.clipLen(x.clip);
        M.posePerson(o, st, st === "climb" ? i / 60 : (i / 60) * 6.283, sp, x);
        for (const j in L) {
          const a = (j[0] === "s" ? 1 : -1) * flex(B[j].quaternion),
            q = L[j];
          if (a < q[0] || a > q[1]) {
            const n = `${st}${x.clip ? ":" + x.clip : ""}${x.atk ? ":" + x.atk.k + x.atk.n : ""}${Object.keys(x)
              .filter((k) => !["clip", "ct", "atk"].includes(k))
              .join("+")} ${j}`;
            const e = out.limits.find((e) => e[0] === n);
            if (!e) out.limits.push([n, Math.round(a)]);
            else if (Math.abs(a) > Math.abs(e[1])) e[1] = Math.round(a);
          }
        }
      }
    }
    return out;
  });
  // what real people do (adults; walking after Inman and Perry, running after Novacheck and Dorn; ranges allow for style)
  const REF = {
    1.4: {
      cadence: [105, 122],
      stride: [1.35, 1.6],
      duty: [0.57, 0.68],
      pelvis: [3, 10],
      list: [4, 12],
      knee: [52, 72],
      hip: [35, 52],
      elbow: [10, 45],
      shoulder: [30, 62],
      bob: [3, 6],
      lean: [0, 6],
      counter: [95, 180],
    },
    3.4: {
      cadence: [150, 178],
      stride: [2.2, 2.7],
      duty: [0.3, 0.45],
      pelvis: [6, 16],
      list: [4, 14],
      knee: [82, 112],
      hip: [48, 75],
      elbow: [65, 125],
      shoulder: [45, 85],
      bob: [6, 11],
      lean: [3, 12],
      counter: [95, 180],
    },
    7.4: {
      cadence: [195, 235],
      stride: [3.8, 4.6],
      duty: [0.16, 0.3],
      pelvis: [8, 24],
      list: [4, 14],
      knee: [108, 138],
      hip: [72, 105],
      elbow: [60, 135],
      shoulder: [85, 135],
      bob: [3.5, 8],
      lean: [5, 16],
      counter: [95, 180],
    },
  };
  for (const k in R.gait) {
    const g = R.gait[k],
      v = k.split(" ")[1],
      f = REF[v],
      w = (a) => a[1] - a[0],
      e = [];
    if (f) {
      for (const q of ["cadence", "stride", "duty", "counter"])
        if (g[q] < f[q][0] || g[q] > f[q][1]) e.push(`${q} ${g[q]} not in ${f[q]}`);
      for (const [q, x] of [
        ["pelvis", w(g.pelvis)],
        ["list", w(g.list)],
        ["knee", g.knee[1]],
        ["hip", w(g.hipFlex)],
        ["shoulder", w(g.shoulder)],
        ["bob", w(g.bob)],
        ["lean", (g.lean[0] + g.lean[1]) / 2],
      ])
        if (x < f[q][0] || x > f[q][1]) e.push(`${q} ${x.toFixed(1)} not in ${f[q]}`);
      if (g.elbow[0] < f.elbow[0] - 5 || g.elbow[1] > f.elbow[1] + 5) e.push(`elbow ${g.elbow}`);
    }
    if (g.slipPct > 4) e.push(`feet slide ${g.slipPct}% (${g.slipCm} cm a stride)`);
    if (g.sinkCm < -1.2) e.push(`foot sinks ${g.sinkCm} cm`);
    if (g.loop > 1) e.push(`loop jumps ${JSON.stringify(g.L_)}`);
    const lim = Math.abs(+v) > 6 ? 17.5 : Math.abs(+v) > 3 ? 14 : 7.5;
    for (const q in g.snap) if (g.snap[q] > lim) e.push(`${q} snaps ${g.snap[q]} at ${g.at[q]} (max ${lim})`);
    if (w(g.headYaw) > 4 || w(g.headPitch) > 4)
      e.push(`head moves yaw ${w(g.headYaw).toFixed(1)} pitch ${w(g.headPitch).toFixed(1)}`);
    if (g.wrist[0] < -60 || g.wrist[1] > 60) e.push(`wrist ${g.wrist}`);
    if (+v > 1 && !(Math.abs(g.lagElbow) % 180 > 6 && w(g.wrist) > 3))
      e.push(`arm joints move together: elbow lag ${g.lagElbow}, wrist range ${w(g.wrist).toFixed(1)}`);
    ok(
      k + " m/s",
      !e.length,
      e.join("; ") || `cadence ${g.cadence}, stride ${g.stride} m, slide ${g.slipPct}%, knee to ${g.knee[1]}`,
    );
  }
  ok(
    "no knee or elbow bends the wrong way or too far in any pose",
    !R.limits.length,
    JSON.stringify(R.limits).slice(0, 700),
  );
});
