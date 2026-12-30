// Writes the map, people, sounds and pictures from public/ into the finished game: large files packed, tables of text
// packed, licences beside them, and a service worker that knows every file, so the game also starts offline.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { packBinary } from "./pack-binary.js";

const ROOT = path.resolve(import.meta.dirname, "../..");
const PUBLIC = path.join(ROOT, "public");
const LICENCES = {
  "three.txt": "node_modules/three/LICENSE",
  "fonts.txt": "src/styles/fonts/LICENSE.txt",
  "open-city-streets.txt": "licenses/open-city-streets.txt",
  "basis-universal.txt": "licenses/basis-universal.txt",
};

export const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));

const write = (file, data) => {
  if (fs.existsSync(file)) throw Error(`Two files want the name ${file}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
};

/** @returns {import("vite").Plugin} */
export const gameAssets = () => {
  let out;
  return {
    name: "game-assets",
    apply: "build",
    configResolved(config) {
      out = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      for (const file of walk(PUBLIC)) {
        const name = path.relative(PUBLIC, file).split(path.sep).join("/");
        const data = fs.readFileSync(file);
        // engine/assets.js asks for table_t.bin when the code asks for table.json
        if (name.endsWith(".json"))
          write(path.join(out, name.replace(/\.json$/, "_t.bin")), zlib.gzipSync(data, { level: 9 }));
        else if (/^(models|textures)\/[\w-]+\.bin$/.test(name)) write(path.join(out, name), packBinary(name, data));
        else write(path.join(out, name), data);
      }
      for (const [name, file] of Object.entries(LICENCES))
        write(path.join(out, "licenses", name), fs.readFileSync(path.join(ROOT, file)));

      const hash = (file) => createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 10);
      const files = Object.fromEntries(
        walk(out)
          .sort()
          .map((file) => [path.relative(out, file).split(path.sep).join("/"), hash(file)]),
      );
      const worker = fs.readFileSync(path.join(import.meta.dirname, "service-worker.js"), "utf8");
      write(path.join(out, "sw.js"), worker.replace("{} /* FILES */", JSON.stringify(files)));
    },
  };
};
