// Lossless packing for the big binary files. Numbers are stored column by column as the difference to the one before,
// low and high bytes apart: gzip then finds far more to shorten. The other half is unpackColumns() in src/engine/assets.js,
// and tests/unit/pack-binary.test.js compares every byte.
import zlib from "node:zlib";

const RAW = 0; // copied
const BYTES = 1; // columns of bytes
const BYTE_STEPS = 2; // columns of differences between bytes
const WORD_STEPS = 3; // columns of differences between 16-bit numbers
const MAGIC = 0x31544754;

// Where the columns are: [offset, kind, columns, rows]
const mesh = (at, { v: points, i: indices }) => [
  [at, WORD_STEPS, 4, points], // position
  [at + points * 8, BYTE_STEPS, 4, points], // normal
  [at + points * 12, WORD_STEPS, 2, points], // place in the picture
  [at + points * 16, BYTES, 4, points], // bones
  [at + points * 20, BYTES, 4, points], // weights
  [at + points * 24, WORD_STEPS, 1, indices],
];

const people = (header, start) =>
  Object.values(header).flatMap((person) => [
    ...(person.at === undefined ? [] : mesh(start + person.at, person)),
    ...(person.far ? mesh(start + person.far.o, person.far) : []),
  ]);

const vehicles = (header, start) =>
  Object.values(header).flatMap((parts) =>
    Object.values(parts).flatMap(([, at, points, indices]) => [
      [start + at, WORD_STEPS, 3, points],
      [start + at + points * 6, WORD_STEPS, 1, indices],
      [start + at + points * 6 + indices * 2, BYTE_STEPS, 4, points],
    ]),
  );

const vehicleWindows = (header, start) =>
  Object.values(header).flatMap(([, , at, middles, indices]) => [
    [start + at, WORD_STEPS, 2, middles],
    [start + at + middles * 4, WORD_STEPS, 1, indices],
  ]);

const WITH_HEADER = {
  "models/people.bin": people,
  "models/people-full.bin": people,
  "models/vehicles.bin": vehicles,
  "models/vehicle-windows.bin": vehicleWindows,
};

function columnsOf(name, data) {
  if (name === "textures/sky.bin") return [[0, WORD_STEPS, 3, 40 * 48 * 24]];
  const layout = WITH_HEADER[name];
  if (!layout) return null;
  const length = data.readUInt32LE(0);
  return layout(JSON.parse(data.subarray(4, 4 + length).toString()), 4 + length);
}

function pack(data, [at, kind, columns, rows]) {
  if (kind === RAW) return data.subarray(at, at + rows);
  const out = Buffer.alloc(columns * rows * (kind === WORD_STEPS ? 2 : 1));
  for (let column = 0; column < columns; column++) {
    let last = 0;
    for (let row = 0; row < rows; row++) {
      if (kind === WORD_STEPS) {
        const value = data.readUInt16LE(at + (row * columns + column) * 2);
        const step = ((value - last) << 16) >> 16;
        const folded = ((step << 1) ^ (step >> 15)) & 0xffff; // small steps up and down both become small numbers
        out[column * rows * 2 + row] = folded & 0xff;
        out[column * rows * 2 + rows + row] = folded >> 8;
        last = value;
      } else {
        const value = data[at + row * columns + column];
        out[column * rows + row] = kind === BYTE_STEPS ? (value - last) & 0xff : value;
        last = value;
      }
    }
  }
  return out;
}

export function packBinary(name, data) {
  const columns = columnsOf(name, data);
  if (!columns) return zlib.gzipSync(data, { level: 9 });

  // fill the gaps between the columns with parts that are only copied
  const parts = [];
  let end = 0;
  for (const part of columns.sort((a, b) => a[0] - b[0])) {
    const [at, kind, width, rows] = part;
    if (at < end) throw Error(`${name}: parts overlap`);
    if (at > end) parts.push([end, RAW, 1, at - end]);
    parts.push(part);
    end = at + width * rows * (kind === WORD_STEPS ? 2 : 1);
  }
  if (end > data.length) throw Error(`${name}: too short`);
  if (end < data.length) parts.push([end, RAW, 1, data.length - end]);

  const head = Uint32Array.from([MAGIC, parts.length, data.length, ...parts.flatMap(([, ...part]) => part)]);
  return zlib.gzipSync(Buffer.concat([Buffer.from(head.buffer), ...parts.map((part) => pack(data, part))]), {
    level: 9,
  });
}
