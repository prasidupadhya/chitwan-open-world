// Reads the height pictures of the map (PNG, 8 bits of red, green and blue) without a canvas. Browsers that protect your
// privacy change the colours that a page reads from a canvas, and one step in the first byte of a height is a cliff of 25 m.

/** The size of a picture and its packed rows. */
export function open(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const rows = [];
  for (let at = 8; at < bytes.length;) {
    const length = view.getUint32(at);
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (view.getUint32(at + 4) === 0x49444154) rows.push(body); // IDAT
    at += 12 + length;
  }
  return { width: view.getUint32(16), height: view.getUint32(20), rows };
}

/** Every row is stored as the difference to its neighbours, in one of five ways. Here are the numbers themselves, three to a point. */
export function colours(raw, width, height) {
  const n = width * 3;
  const out = new Uint8Array(n * height);
  for (let y = 0, i = 0, o = 0; y < height; y++) {
    const way = raw[i++];
    for (let x = 0; x < n; x++, i++, o++) {
      const left = x > 2 ? out[o - 3] : 0;
      const up = y ? out[o - n] : 0;
      let guess = 0;
      if (way === 1) guess = left;
      else if (way === 2) guess = up;
      else if (way === 3) guess = (left + up) >> 1;
      else if (way === 4) {
        const corner = y && x > 2 ? out[o - n - 3] : 0;
        const a = Math.abs(up - corner);
        const b = Math.abs(left - corner);
        const c = Math.abs(left + up - 2 * corner);
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      out[o] = raw[i] + guess;
    }
  }
  return out;
}

/** @param {Blob} file */
export async function readPng(file) {
  const { width, height, rows } = open(new Uint8Array(await file.arrayBuffer()));
  const raw = new Blob(rows).stream().pipeThrough(new DecompressionStream("deflate"));
  return { width, height, data: colours(new Uint8Array(await new Response(raw).arrayBuffer()), width, height) };
}
