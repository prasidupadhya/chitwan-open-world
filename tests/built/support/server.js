// A plain web server for the finished game. It can hold files back, lose each of them once or go away, to play a slow, weak
// or missing network.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const DIST = path.resolve(import.meta.dirname, "../../../dist");
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".wasm": "application/wasm",
  ".ktx2": "image/ktx2",
};

export async function serveDist({ hold = null, lose = null } = {}) {
  if (!fs.existsSync(path.join(DIST, "index.html"))) throw Error("No finished game in dist/. Run: npm run build");
  const state = { online: true, missing: [], lost: new Set() };
  let release;
  const released = new Promise((resolve) => (release = resolve));
  const server = http.createServer(async (request, response) => {
    if (!state.online) return request.socket.destroy();
    const name = decodeURIComponent(request.url.split("?")[0]).replace(/\/$/, "/index.html");
    if (hold?.test(name)) await released;
    if (lose?.test(name) && !state.lost.has(name)) {
      state.lost.add(name);
      return response.writeHead(503).end();
    }
    const file = path.join(DIST, name);
    if (!fs.existsSync(file)) {
      state.missing.push(name);
      return response.writeHead(404).end();
    }
    const body = fs.readFileSync(file);
    response.writeHead(200, {
      "content-type": TYPES[path.extname(file)] || "application/octet-stream",
      "content-length": body.length,
    });
    response.end(body);
  });
  await new Promise((resolve) => server.listen(0, resolve));
  return Object.assign(state, {
    url: `http://localhost:${server.address().port}/`,
    release,
    close: () => server.close(),
  });
}
