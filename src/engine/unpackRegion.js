// One 8 km region picture -> heights (0.1 m), land class, river level and park flag.
export function unpack(d, W) {
  const n = 3,
    h = new Uint16Array(513 * 513),
    c = new Uint8Array(513 * 513),
    l = new Uint16Array(129 * 129),
    p = new Uint8Array(129 * 129);
  for (let i = 0; i < 513 * 513; i++) {
    h[i] = (d[i * n] << 8) | d[i * n + 1];
    c[i] = d[i * n + 2];
  }
  for (let y = 0; y < 129; y++)
    for (let x = 0; x < 129; x++) {
      const o = ((513 + y) * W + x) * n,
        k = y * 129 + x;
      l[k] = (d[o] << 8) | d[o + 1];
      p[k] = d[o + 2] > 99 ? 1 : 0;
    }
  return { h, c, l, p };
}
