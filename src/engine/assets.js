// Where files come from. Paths are inside public/, for example "models/people.bin".

/** The address of a file. The one-file version (scripts/build/single-file.js) hands out its own. */
export const FILE = (path, address = path) => globalThis.EMBED?.(path) || address;

// Undoes scripts/build/pack-binary.js: columns of differences back to the numbers they came from.
export function unpackColumns(buffer) {
  const [magic, count, length] = new Uint32Array(buffer, 0, 3);
  if (magic !== 0x31544754) return buffer;
  const parts = new Uint32Array(buffer, 12, count * 3);
  const packed = new Uint8Array(buffer, 12 + count * 12);
  const out = new Uint8Array(length);
  let from = 0;
  let to = 0;
  for (let k = 0; k < count; k++) {
    const kind = parts[k * 3];
    const columns = parts[k * 3 + 1];
    const rows = parts[k * 3 + 2];
    if (kind === 0) {
      out.set(packed.subarray(from, from + rows), to);
      from += rows;
      to += rows;
    } else if (kind === 3) {
      for (let column = 0; column < columns; column++, from += rows * 2) {
        for (let row = 0, last = 0, w = to + column * 2; row < rows; row++, w += columns * 2) {
          const folded = packed[from + row] | (packed[from + rows + row] << 8);
          last = (last + ((folded >> 1) ^ -(folded & 1))) & 65535;
          out[w] = last;
          out[w + 1] = last >> 8;
        }
      }
      to += columns * rows * 2;
    } else {
      for (let column = 0; column < columns; column++, from += rows) {
        for (let row = 0, last = 0, w = to + column; row < rows; row++, w += columns)
          out[w] = last = kind === 2 ? (last + packed[from + row]) & 255 : packed[from + row];
      }
      to += columns * rows;
    }
  }
  return out.buffer;
}

/** Tries again when something is lost on the way: a weak connection drops one file in a hundred. */
export async function retry(get) {
  for (let i = 0; ; i++)
    try {
      return await get();
    } catch (error) {
      if (i > 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** i));
    }
}

/** Fetches a file. `seen(share)` hears how much of it has arrived, from 0 to 1, if the server says how long the file is. */
export async function whole(path, seen) {
  const response = await fetch(FILE(path));
  if (!response.ok) throw Error(`${path}: HTTP ${response.status}`);
  const length = +response.headers.get("content-length");
  if (!seen || !length || !response.body) return response.blob();
  let got = 0;
  const count = new TransformStream({
    transform(chunk, out) {
      seen((got += chunk.length) / length);
      out.enqueue(chunk);
    },
  });
  return new Response(response.body.pipeThrough(count)).blob();
}

/** Fetches a binary file and unpacks it if it is packed. */
export async function bin(path, seen) {
  const buffer = await (await whole(path, seen)).arrayBuffer();
  const [a, b] = new Uint8Array(buffer, 0, 2);
  if (a !== 31 || b !== 139) return buffer; // not gzip
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
  return unpackColumns(await new Response(stream).arrayBuffer());
}

/** Fetches a table. In the finished game map/main.json is packed as map/main_t.bin. */
export const json = async (path) =>
  JSON.parse(new TextDecoder().decode(await bin(globalThis.__PACKED__ ? path.replace(/\.json$/, "_t.bin") : path)));
