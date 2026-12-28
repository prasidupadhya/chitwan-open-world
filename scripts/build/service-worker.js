// Keeps the game on the computer after the first visit: the next start needs no download, and it also works offline. A changed file has a new hash and is fetched again.
const FILES = {} /* FILES */,
  NAME = "chitwan-v1",
  root = new URL("./", self.location).href,
  key = (f) => root + f + "?" + FILES[f];
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(NAME),
        ok = new Set(Object.keys(FILES).map(key));
      for (const q of await c.keys()) if (!ok.has(q.url)) await c.delete(q);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(root) || e.request.headers.has("range")) return;
  const f = decodeURI(e.request.url.slice(root.length).split(/[?#]/)[0]) || "index.html";
  if (!FILES[f]) return;
  e.respondWith(
    (async () => {
      const c = await caches.open(NAME),
        get = async () => {
          const r = await fetch(e.request);
          if (r.status === 200) e.waitUntil(c.put(key(f), r.clone()).catch(() => {}));
          return r;
        };
      if (f === "index.html") return get().catch(async () => (await c.match(key(f))) || Response.error());
      /* the page itself: newest first */ return (await c.match(key(f))) || get();
    })(),
  );
});
