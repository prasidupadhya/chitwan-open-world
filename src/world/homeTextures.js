// Brick, planks, paving, water light and leaves for the house, all painted by code.

import * as THREE from "three";
import { TAU, rngOf } from "./world.js";

export const cv = (w, h, f, srgb = true) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  f(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  cv.bin?.push(t);
  return t;
};

export const brickT = () => {
  const r = rngOf(12),
    L = [];
  for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) L.push([x * 32 + (y & 1) * 16, y * 16, r(), r()]);
  const f = (g, b) => {
    g.fillStyle = b ? "#222" : "#8f7d6c";
    g.fillRect(0, 0, 256, 256);
    for (const [x, y, a, c] of L) {
      const v = a * 34;
      g.fillStyle = b
        ? `rgb(${190 + c * 50},${190 + c * 50},${190 + c * 50})`
        : `rgb(${132 + v},${58 + v * 0.55},${42 + v * 0.4})`;
      g.fillRect(x + 1, y + 1, 30, 13.5);
      if (!b && c > 0.82) {
        g.fillStyle = "rgba(40,20,14,.35)";
        g.fillRect(x + 1, y + 1, 30, 13.5);
      }
    }
  };
  return [cv(256, 256, (g) => f(g, 0)), cv(256, 256, (g) => f(g, 1), false)];
};

export const plankT = (base, n, gap) =>
  cv(256, 256, (g) => {
    const r = rngOf(n * 7),
      W = 256 / n;
    for (let i = 0; i < n; i++) {
      const v = (r() - 0.5) * 30;
      g.fillStyle = `rgb(${base[0] + v},${base[1] + v * 0.8},${base[2] + v * 0.6})`;
      g.fillRect(i * W, 0, W, 256);
      for (let k = 0; k < 26; k++) {
        g.strokeStyle = `rgba(${r() < 0.5 ? "30,14,6" : "255,220,180"},${0.05 + r() * 0.1})`;
        g.lineWidth = 0.6 + r();
        const x = i * W + r() * W;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + r() * 4 - 2, 80, x + r() * 4 - 2, 170, x, 256);
        g.stroke();
      }
      g.fillStyle = gap;
      g.fillRect(i * W, 0, 1.6, 256);
    }
  });

export const paverT = () =>
  cv(512, 512, (g) => {
    const r = rngOf(3);
    g.fillStyle = "#77756f";
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 2; x++) {
        const v = r() * 20;
        g.fillStyle = `rgb(${184 + v},${182 + v},${176 + v})`;
        g.fillRect(x * 256 + 3 + (y & 1 ? 128 : 0), y * 128 + 3, 250, 122);
        if (y & 1) g.fillRect(-125, y * 128 + 3, 250, 122);
      }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "60,58,52" : "255,255,250"},${r() * 0.13})`;
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
  });

export const causticT = () =>
  cv(256, 256, (g) => {
    const im = g.createImageData(256, 256),
      r = rngOf(9),
      P = Array.from({ length: 46 }, () => [r() * 256, r() * 256]);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        let a = 1e9,
          b = 1e9;
        for (const [u, v] of P) {
          let dx = Math.abs(x - u),
            dy = Math.abs(y - v);
          dx = Math.min(dx, 256 - dx);
          dy = Math.min(dy, 256 - dy);
          const d = dx * dx + dy * dy;
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) b = d;
        }
        const e =
            Math.exp(-(Math.sqrt(b) - Math.sqrt(a)) * 0.5) * (0.55 + 0.45 * Math.sin(x * 0.049) * Math.sin(y * 0.049)),
          o = (y * 256 + x) * 4,
          t = x % 32 < 1 || y % 32 < 1 ? 0.9 : 1;
        im.data[o] = (74 + e * 105) * t;
        im.data[o + 1] = (168 + e * 66) * t;
        im.data[o + 2] = (186 + e * 56) * t;
        im.data[o + 3] = 255;
      }
    g.putImageData(im, 0, 0);
  });

export const hillsT = () =>
  cv(512, 256, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 256);
    s.addColorStop(0, "#f0a35c");
    s.addColorStop(0.5, "#f7d9a8");
    s.addColorStop(1, "#6f8f72");
    g.fillStyle = s;
    g.fillRect(0, 0, 512, 256);
    for (const [c, y, a, q] of [
      ["#fdf6ee", 120, 62, 3],
      ["#8b7fa0", 160, 30, 5],
      ["#3f5c52", 196, 20, 8],
      ["#22362f", 226, 12, 13],
    ]) {
      const r = rngOf(q);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, 256);
      for (let x = 0; x <= 512; x += 16)
        g.lineTo(x, y - a * Math.abs(Math.sin(x * 0.011 * q * 0.4 + q)) - r() * a * 0.5);
      g.lineTo(512, 256);
      g.fill();
    }
  }); // a painting for the living room

export const leafT = () =>
  cv(128, 128, (g) => {
    const r = rngOf(6);
    for (let i = 0; i < 90; i++) {
      const a = r() * TAU,
        d = Math.sqrt(r()) * 52,
        v = 150 + r() * 100;
      g.save();
      g.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d);
      g.rotate(r() * TAU);
      g.fillStyle = `rgb(${v},${v},${v * 0.8})`;
      g.beginPath();
      g.ellipse(0, 0, 9, 3.6, 0, 0, 7);
      g.fill();
      g.restore();
    }
  });
