// House fronts: one picture with 4 x 8 cells, each cell one bay of one storey, and what stands behind the glass.

import * as SHOP from "./bazaar.js";
import { lights, night, power } from "../render/sharedUniforms.js";
import { canvas, tex } from "./materials.js";
import { rngOf } from "./world.js";

// ---------- facade atlas: 4x8 cells, one cell = one bay of one storey ----------

export const uvCell = (k) => {
    const e = 0.006,
      x = (k % 4) / 4,
      y = 1 - (k >> 2) / 8;
    return [x + e, y - 0.125 + e / 2, x + 0.25 - e, y - e / 2];
  },
  isShop = (k) => k === 6 || k === 14 || (k >= 16 && k < 26),
  isShut = (k) => k === 5 || k === 13 || k === 26 || k === 27;

export const K = {
  PLAIN: 0,
  WIN: 1,
  WIN2: 2,
  WINAC: 3,
  DOORWIN: 4,
  SHUT: 5,
  SHOP: 6,
  GLASS: 7,
  GATE: 8,
  BRICK: 9,
  BRICKWIN: 10,
  TIN: 11,
  CURTAIN: 12,
  SHUT2: 13,
  SHOP2: 14,
  SOLID: 15,
};

export let mats;

export const usePhotos = (picture) => (mats = picture);

export const mat4 = (g, k, x, y, w, h) =>
  mats && g.drawImage(mats, (k % 2) * 512, (k >> 1) * 512, 512, 512, x, y, w, h); // photographed asphalt, plaster, brick, planks (Poly Haven, CC0; scripts/textures/materials.py)

export function facadeAtlas(CELL) {
  const r = rngOf(7),
    S = CELL * 4,
    night_ = canvas(S, S * 2, (g) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, S, S * 2);
    }),
    gn = night_.getContext("2d");
  const day = canvas(S, S * 2, (g) => {
    const cell = (k, f) => {
      for (const [q, isN] of [
        [g, 0],
        [gn, 1],
      ]) {
        q.save();
        q.beginPath();
        q.rect((k % 4) * CELL, (k >> 2) * CELL, CELL, CELL);
        q.clip();
        q.translate((k % 4) * CELL, (k >> 2) * CELL);
        q.scale(CELL / 100, CELL / 100);
        f(q, isN);
        q.restore();
      }
    };
    const plaster = (q, n, base = "#f4f1ea") => {
      if (n) return;
      q.fillStyle = base;
      q.fillRect(0, 0, 100, 100);
      if (mats) {
        q.globalCompositeOperation = "multiply";
        for (const [x, y] of [
          [0, 0],
          [60, 0],
          [0, 60],
          [60, 60],
        ])
          mat4(q, 1, x, y, 60, 60);
        q.globalCompositeOperation = "source-over";
      }
      for (let i = 0; i < (mats ? 40 : 240); i++) {
        q.fillStyle = `rgba(${r() < 0.5 ? "70,60,45" : "255,255,255"},${r() * 0.05})`;
        q.fillRect(r() * 100, r() * 100, 4 + r() * 22, 0.6 + r() * 5);
      }
      const s = q.createLinearGradient(0, 0, 0, 100);
      s.addColorStop(0, "rgba(60,50,40,.22)");
      s.addColorStop(0.1, "rgba(60,50,40,.03)");
      s.addColorStop(0.9, "rgba(60,50,40,0)");
      s.addColorStop(1, "rgba(60,50,40,.2)");
      q.fillStyle = s;
      q.fillRect(0, 0, 100, 100);
      for (let i = 0; i < 9; i++) {
        q.fillStyle = `rgba(50,45,35,${0.03 + r() * 0.07})`;
        q.fillRect(r() * 100, 3, 0.6 + r() * 1.6, 12 + r() * 40);
      }
      q.fillStyle = "rgba(0,0,0,.18)";
      q.fillRect(0, 4.2, 100, 0.8);
      q.fillStyle = "rgba(255,255,255,.5)";
      q.fillRect(0, 0, 100, 4.2);
    };
    const win = (q, n, x, y, w, h, o = {}) => {
      if (n) {
        q.fillStyle = o.cold ? "#cfe4ff" : "#ffcf86";
        q.fillRect(x, y, w, h);
        q.fillStyle = "rgba(0,0,0,.35)";
        q.fillRect(x, y, w * 0.3, h);
        q.fillRect(x + w * 0.7, y, w * 0.3, h);
        return;
      }
      q.fillStyle = "rgba(0,0,0,.28)";
      q.fillRect(x - 2.5, y - 1, w + 6, h + 5);
      q.fillStyle = "#fbfaf6";
      q.fillRect(x - 3, y - 3, w + 6, h + 6);
      q.fillStyle = o.frame || "#5b3a22";
      q.fillRect(x - 1, y - 1, w + 2, h + 2);
      q.clearRect(x, y, w, h);
      q.fillStyle = "rgba(46,60,68,.4)";
      q.fillRect(
        x,
        y,
        w,
        h,
      ); /* glass: half open in alpha, so the wall shader knows where to look into the room; bars and frames painted over it stay solid */
      q.fillStyle = o.frame || "#5b3a22";
      const m = o.m || 2;
      for (let i = 1; i < m; i++) q.fillRect(x + (w * i) / m - 0.9, y, 1.8, h);
      q.fillRect(x, y + h * 0.28, w, 1.3);
      q.strokeStyle = "rgba(225,225,220,.75)";
      q.lineWidth = 0.55;
      q.beginPath();
      for (let i = 1; i < 6; i++) {
        q.moveTo(x, y + (h * i) / 6);
        q.lineTo(x + w, y + (h * i) / 6);
      }
      for (let i = 1; i < 8; i++) {
        q.moveTo(x + (w * i) / 8, y);
        q.lineTo(x + (w * i) / 8, y + h);
      }
      q.stroke();
      q.fillStyle = "#d9d4c9";
      q.fillRect(x - 5, y + h + 2, w + 10, 2.6);
    };
    const bricks = (q, n) => {
      if (n) return;
      q.fillStyle = "#b9a28c";
      q.fillRect(0, 0, 100, 100);
      if (mats) for (let i = 0; i < 9; i++) mat4(q, 2, (i % 3) * 33.334, ((i / 3) | 0) * 33.334, 33.5, 33.5);
      else
        for (let y = 0; y < 34; y++)
          for (let x = -1; x < 14; x++) {
            const v = r() * 46;
            q.fillStyle = `rgb(${132 + v},${82 + v * 0.6},${64 + v * 0.5})`;
            q.fillRect(x * 7.7 + (y % 2) * 3.8, y * 3, 7.1, 2.5);
          }
      q.fillStyle = "#a9a49a";
      q.fillRect(0, 0, 100, 7);
    };
    const shutter = (q, n, c) => {
      plaster(q, n);
      if (n) return;
      q.fillStyle = "#4b4b48";
      q.fillRect(6, 24, 88, 76);
      for (let y = 0; y < 25; y++) {
        q.fillStyle = c;
        q.fillRect(7, 25 + y * 3, 86, 2.5);
        q.fillStyle = "rgba(255,255,255,.22)";
        q.fillRect(7, 25 + y * 3, 86, 0.7);
      }
      q.fillStyle = "#222";
      q.fillRect(46, 94, 8, 3);
    };
    const shop = (q, n, cols) => {
      plaster(q, n);
      if (n) {
        q.fillStyle = "#ffe9c0";
        q.fillRect(6, 24, 88, 76);
        q.fillStyle = "rgba(0,0,0,.45)";
        q.fillRect(6, 62, 88, 38);
        return;
      }
      q.fillStyle = "#1d1a18";
      q.fillRect(6, 24, 88, 76);
      q.fillStyle = "#79706a";
      q.fillRect(6, 24, 88, 5);
      for (let s = 0; s < 5; s++) {
        q.fillStyle = "#6b5b48";
        q.fillRect(9, 42 + s * 12, 82, 1.4);
        for (let x = 10; x < 88;) {
          const w_ = 3 + r() * 6,
            h = 4 + r() * 6.5;
          q.fillStyle = cols[(r() * cols.length) | 0];
          q.fillRect(x, 42 + s * 12 - h, w_, h);
          q.fillStyle = "rgba(255,255,255,.25)";
          q.fillRect(x, 42 + s * 12 - h, w_, 1);
          x += w_ + 0.8;
        }
      }
      q.fillStyle = "#8b6a45";
      q.fillRect(10, 84, 56, 16);
    };
    cell(0, plaster);
    cell(1, (q, n) => {
      plaster(q, n);
      win(q, n, 24, 26, 52, 42);
    });
    cell(2, (q, n) => {
      plaster(q, n);
      win(q, n, 8, 24, 34, 46, { frame: "#e8e8e6", curtain: "rgba(90,130,170,.5)" });
      win(q, n, 58, 24, 34, 46, { frame: "#e8e8e6", curtain: "rgba(90,130,170,.5)" });
    });
    cell(3, (q, n) => {
      plaster(q, n);
      win(q, n, 12, 26, 46, 42, { frame: "#40454a", cold: 1 });
    });
    cell(4, (q, n) => {
      plaster(q, n);
      win(q, n, 40, 26, 48, 40, { m: 3 });
      if (!n) {
        q.fillStyle = "#4a2d18";
        q.fillRect(8, 24, 24, 74);
        q.fillStyle = "#6d4526";
        q.fillRect(10, 27, 9, 32);
        q.fillRect(21, 27, 9, 32);
        q.fillRect(10, 63, 9, 32);
        q.fillRect(21, 63, 9, 32);
      }
    });
    cell(5, (q, n) => shutter(q, n, "#2f6f9a"));
    cell(13, (q, n) => shutter(q, n, "#8d9693"));
    cell(6, (q, n) => shop(q, n, ["#d23b2e", "#f0b429", "#2e8b57", "#e8e4d8", "#2a62b8", "#e76f51", "#8e3b8a"]));
    cell(14, (q, n) => shop(q, n, ["#f5d0c5", "#c2185b", "#00897b", "#ffd54f", "#5e35b1", "#eceff1", "#ef6c00"]));
    cell(7, (q, n) => {
      plaster(q, n);
      if (n) {
        q.fillStyle = "#dff0ff";
        q.fillRect(5, 22, 90, 76);
        return;
      }
      const s = q.createLinearGradient(0, 20, 100, 100);
      s.addColorStop(0, "#8fb0bd");
      s.addColorStop(0.5, "#2c4048");
      s.addColorStop(1, "#1a2529");
      q.fillStyle = "#9a9d9f";
      q.fillRect(4, 20, 92, 80);
      q.fillStyle = s;
      q.fillRect(6, 23, 88, 76);
      q.fillStyle = "#c9cccd";
      for (const x of [34, 64]) q.fillRect(x, 23, 1.6, 76);
      q.fillStyle = "rgba(255,255,255,.12)";
      q.beginPath();
      q.moveTo(12, 99);
      q.lineTo(40, 23);
      q.lineTo(54, 23);
      q.lineTo(26, 99);
      q.fill();
    });
    cell(8, (q, n) => {
      plaster(q, n);
      if (n) return;
      q.fillStyle = "#3a2516";
      q.fillRect(32, 22, 36, 78);
      q.fillStyle = "#704626";
      for (const [x, y] of [
        [35, 26],
        [52, 26],
        [35, 62],
        [52, 62],
      ])
        q.fillRect(x, y, 13, 32);
      q.fillStyle = "#d6b04b";
      q.fillRect(49, 58, 2, 6);
    });
    cell(9, bricks);
    cell(10, (q, n) => {
      bricks(q, n);
      win(q, n, 24, 28, 50, 40);
    });
    cell(11, (q, n) => {
      if (n) return;
      for (let x = 0; x < 100; x += 4) {
        const s = q.createLinearGradient(x, 0, x + 4, 0);
        s.addColorStop(0, "#c8cccd");
        s.addColorStop(0.5, "#8a9194");
        s.addColorStop(1, "#c8cccd");
        q.fillStyle = s;
        q.fillRect(x, 0, 4, 100);
      }
      for (let i = 0; i < 26; i++) {
        q.fillStyle = `rgba(140,72,30,${r() * 0.2})`;
        q.fillRect(r() * 100, r() * 100, 2 + r() * 8, 8 + r() * 30);
      }
    });
    cell(12, (q, n) => {
      if (n) {
        for (let y = 0; y < 3; y++)
          for (let x = 0; x < 3; x++)
            if (r() < 0.55) {
              q.fillStyle = "#c79a5c";
              q.fillRect(x * 33 + 2, y * 33 + 2, 30, 30);
            }
        return;
      }
      q.fillStyle = "#aab3b8";
      q.fillRect(0, 0, 100, 100);
      for (let y = 0; y < 3; y++)
        for (let x = 0; x < 3; x++) {
          const s = q.createLinearGradient(0, y * 33, 0, y * 33 + 33);
          s.addColorStop(0, "#5fa0c0");
          s.addColorStop(1, "#24506b");
          q.clearRect(x * 33.3 + 1, y * 33.3 + 1, 31.4, 31.4);
          q.globalAlpha = 0.4;
          q.fillStyle = s;
          q.fillRect(x * 33.3 + 1, y * 33.3 + 1, 31.4, 31.4);
          q.globalAlpha = 1;
        }
    });
    for (let k = 0; k < 10; k++)
      cell(16 + k, (q, n) => {
        plaster(q, n);
        SHOP.shopArt(q, n, k, r);
      });
    for (const k of [0, 1])
      cell(26 + k, (q, n) => {
        shutter(q, n, k ? "#9aa3a5" : "#7f8a8d");
        if (!n) SHOP.shutterAd(q, k);
      });
    cell(15, (q, n) => {
      if (!n) {
        q.fillStyle = "#fff";
        q.fillRect(0, 0, 100, 100);
      }
    });
  });
  return [tex(day), tex(night_)];
}

export const litPatch = (m, glass) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = night;
    s.uniforms.uPow = power;
    s.uniforms.uUp = lights;
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uNight,uPow,uUp;")
      .replace(
        "#include <color_fragment>",
        (glass ? "float lum0=dot(diffuseColor.rgb,vec3(.33)); " : "") + "diffuseColor.rgb*=vColor.rgb;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.a * uNight * uPow * step(vColor.a,.5+.51*uUp);",
      );
    if (glass)
      s.fragmentShader = s.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor=roughness*mix(.2,1.,smoothstep(.015,.16,lum0));",
      );
  };
  m.customProgramCacheKey = () => "lit" + !!glass;
  return m;
};

// Windows, doors and shops have real depth: for each pixel the line of sight is followed into the opening until it meets the glass, a side wall, the floor or the shelves at the back.
export const OPEN = {
  1: [[24, 26, 52, 42], 0.16],
  2: [[8, 24, 34, 46], 0.16, [58, 24, 34, 46]],
  3: [[12, 26, 46, 42], 0.16],
  4: [[40, 26, 48, 40], 0.16, [8, 24, 24, 74]],
  5: [[6, 24, 88, 76], 0.16],
  6: [[6, 24, 88, 76], 2.6],
  7: [[4, 20, 92, 80], 0.22],
  8: [[32, 22, 36, 78], 0.22],
  10: [[24, 28, 50, 40], 0.14],
  13: [[6, 24, 88, 76], 0.16],
  14: [[6, 24, 88, 76], 2.6],
  26: [[6, 24, 88, 76], 0.16],
  27: [[6, 24, 88, 76], 0.16],
};

for (let k = 16; k < 26; k++) OPEN[k] = [[6, 24, 88, 76], [2.6, 2.4, 1.7, 3, 1.7, 2.2, 2.6, 2.4, 1.5, 2.2][k - 16]];
