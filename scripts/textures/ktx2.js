// Packs the pictures of people, bark and rooms as KTX2 (ETC1S): the graphics chip keeps them compressed, a sixth of the memory of a plain picture.
// Reads scripts/textures/sources/**.webp, writes public/textures/**.ktx2. The two tools are only needed for this:
//   npm install --no-save ktx2-encoder@0.6.0 sharp && node scripts/textures/ktx2.js [name...]
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const FROM = path.join(import.meta.dirname, "sources");
const TO = path.resolve(import.meta.dirname, "../../public/textures");
// three.js cannot turn a compressed picture, so these two are stored upside down, as their shaders read them
const UPSIDE_DOWN = new Set(["bark.webp", "rooms.webp"]);

async function pack(name) {
  const { encodeToKTX2 } = await import("ktx2-encoder");
  const { default: sharp } = await import("sharp");
  const picture = sharp(path.join(FROM, name));
  if (UPSIDE_DOWN.has(name)) picture.flip();
  const { hasAlpha } = await picture.metadata();
  const file = await encodeToKTX2(await picture.png().toBuffer(), {
    isUASTC: false, // ETC1S
    qualityLevel: 255,
    compressionLevel: 3,
    generateMipmap: true,
    needSupercompression: true,
    isPerceptual: true,
    isSetKTX2SRGBTransferFunc: true,
    imageDecoder: async (buffer) => {
      const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      if (!hasAlpha) for (let i = 3; i < data.length; i += 4) data[i] = 255;
      return { data: new Uint8Array(data), width: info.width, height: info.height };
    },
  });
  const out = path.join(TO, name.replace(/webp$/, "ktx2"));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, file);
}

if (process.argv[2] === "--one") await pack(process.argv[3]);
else {
  const wanted = process.argv.slice(2);
  const names = fs
    .readdirSync(FROM, { recursive: true })
    .filter((name) => name.endsWith(".webp") && (!wanted.length || wanted.some((part) => name.includes(part))));
  const run = promisify(execFile);
  const worker = async () => {
    for (let name = names.pop(); name; name = names.pop())
      await run(process.execPath, [import.meta.filename, "--one", name]);
  };
  await Promise.all(Array.from({ length: Math.max(1, os.availableParallelism() - 2) }, worker));
}
