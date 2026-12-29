// What fills the memory, by kind of object:  node scripts/dev/heap.js [high|medium|low]
import { openGame } from "./open-game.js";

const { page: p, close } = await openGame({ graphics: process.argv[2] || "medium", width: 200, height: 120 });
await p.evaluate(async () => {
  VIEW.rush = 1;
  for (let i = 0; i < 100; i++) {
    STEP(1 / 60);
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
  VIEW.render(0.016);
});
const c = await p.context().newCDPSession(p);
await c.send("HeapProfiler.collectGarbage");
let S = "";
c.on("HeapProfiler.addHeapSnapshotChunk", (e) => (S += e.chunk));
await c.send("HeapProfiler.takeHeapSnapshot", { reportProgress: false });
const h = JSON.parse(S),
  F = h.snapshot.meta.node_fields,
  n = F.length,
  ti = F.indexOf("type"),
  ni = F.indexOf("name"),
  si = F.indexOf("self_size"),
  types = h.snapshot.meta.node_types[0],
  m = new Map();
let tot = 0;
for (let i = 0; i < h.nodes.length; i += n) {
  const t = types[h.nodes[i + ti]],
    k = t === "object" || t === "native" ? t + " " + h.strings[h.nodes[i + ni]].slice(0, 50) : t,
    s = h.nodes[i + si];
  tot += s;
  const o = m.get(k) || [0, 0];
  o[0] += s;
  o[1]++;
  m.set(k, o);
}
console.log("total MB", (tot / 1e6).toFixed(1));
for (const [k, [s, q]] of [...m].sort((a, b) => b[1][0] - a[1][0]).slice(0, 18))
  console.log((s / 1e6).toFixed(1).padStart(7), String(q).padStart(8), k);
const big = [];
for (let i = 0; i < h.nodes.length; i += n)
  if (h.nodes[i + si] > 4e5)
    big.push([h.nodes[i + si], types[h.nodes[i + ti]], h.strings[h.nodes[i + ni]].slice(0, 70)]);
big.sort((a, b) => b[0] - a[0]);
console.log(
  big
    .slice(0, 14)
    .map((q) => (q[0] / 1e6).toFixed(1) + " " + q[1] + " " + q[2])
    .join("\n"),
);
await close();
