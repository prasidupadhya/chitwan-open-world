// Packs the whole game into one HTML file that opens with a double click: no server, no internet.
//   npm run build:single        writes dist-single/chitwan.html
import fs from "node:fs";
import path from "node:path";
import { build } from "vite";
import { walk } from "./game-assets.js";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(ROOT, "dist-single");
const PARTS = path.join(OUT, "parts");
const TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ktx2": "image/ktx2",
  ".hdr": "application/octet-stream",
  ".js": "text/javascript",
  ".wasm": "application/wasm",
  ".mp3": "audio/mpeg",
  ".webm": "video/webm",
  ".json": "application/json",
  ".bin": "application/octet-stream",
};

await build({
  root: ROOT,
  logLevel: "warn",
  build: { outDir: PARTS, emptyOutDir: true, rolldownOptions: { output: { codeSplitting: false } } },
});

const TRANSCODER = /^assets\/basis_transcoder/; // unpacks the pictures, in a worker of its own
const read = (file) => fs.readFileSync(path.join(PARTS, file));
const names = walk(PARTS).map((file) => path.relative(PARTS, file).split(path.sep).join("/"));
const only = (ending) => {
  const found = names.filter((name) => name.startsWith("assets/") && !TRANSCODER.test(name) && name.endsWith(ending));
  if (found.length !== 1) throw Error(`Expected one ${ending} file, found ${found.length}`);
  return found[0];
};

const css = read(only(".css"))
  .toString()
  .replace(/url\(["']?([^"')]+\.woff2)["']?\)/g, (_, name) => {
    const font = read(`assets/${path.basename(name)}`).toString("base64");
    return `url(data:font/woff2;base64,${font})`;
  });
const js = read(only(".js"))
  .toString()
  .replace(/<\/script/gi, "<\\/script")
  .replace(/<!--/g, "<\\!--");

// every file of the game as text inside the page; the first request for it turns it into an address
const inside = names.filter((name) => TRANSCODER.test(name) || /^(audio|map|models|phone|textures)\//.test(name));
const files = inside.map((name) => `<script type="x/file" id="f:${name}">${read(name).toString("base64")}</script>`);
const handOut = `(() => {
  const types = ${JSON.stringify(TYPES)}, known = new Map();
  globalThis.EMBED = (name) => {
    if (known.has(name)) return known.get(name);
    const element = document.getElementById("f:" + name);
    if (!element) return "data:,";
    const text = atob(element.textContent), bytes = new Uint8Array(text.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = text.charCodeAt(i);
    element.remove();
    const address = URL.createObjectURL(new Blob([bytes], { type: types[name.slice(name.lastIndexOf("."))] }));
    known.set(name, address);
    return address;
  };
})()`;

const page = read("index.html")
  .toString()
  .replace(/<link rel="manifest"[^>]*>\s*/, "")
  .replace(/(src|href)="\.\/(brand\/[^"]+)"/g, (_, attribute, name) => {
    return `${attribute}="data:${TYPES[path.extname(name)]};base64,${read(name).toString("base64")}"`;
  })
  .replace(/<link rel="modulepreload"[^>]*>\s*/g, "")
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace(/<script type="module"[^>]*><\/script>\s*/, "")
  .replace(
    "</body>",
    () => `${files.join("\n")}\n<script>${handOut}</script>\n<script type="module">${js}</script>\n</body>`,
  );
if (!page.includes("globalThis.EMBED") || /(src|href)="\.\/(assets|brand)/.test(page))
  throw Error("The page has changed");
fs.writeFileSync(path.join(OUT, "chitwan.html"), page);
fs.rmSync(PARTS, { recursive: true });
console.log(`dist-single/chitwan.html: ${inside.length} files inside, ${(page.length / 1e6).toFixed(0)} MB`);
