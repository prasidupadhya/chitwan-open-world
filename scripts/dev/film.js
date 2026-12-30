// Takes pictures and measurements in the running game:
//   npm run film -- places                      scripts/dev/scenes/places.js, pictures in pictures/places
//   GFX=high W=1280 H=720 npm run film -- places
//   OUT=before npm run film -- places           pictures in pictures/before
// A scene is a module with a default function. It gets the tools of scene-tools.js and returns what to print.
import fs from "node:fs";
import path from "node:path";
import { openGame } from "./open-game.js";

const scene = process.argv[2];
const known = fs.readdirSync(path.join(import.meta.dirname, "scenes")).map((file) => path.parse(file).name);
if (!known.includes(scene)) throw Error(`Which scene? ${known.join(", ")}`);
const folder = path.join("pictures", process.env.OUT || scene);
fs.mkdirSync(folder, { recursive: true });

const { page, errors, close } = await openGame({
  graphics: process.env.GFX || "medium",
  width: Number(process.env.W) || 640,
  height: Number(process.env.H) || 360,
});
await page.exposeFunction("savePicture", (name, data) =>
  fs.writeFileSync(path.join(folder, `${name}.jpg`), Buffer.from(data.split(",")[1], "base64")),
);
const result = await page.evaluate(async (name) => {
  UIX.instant = 1;
  G.p.god = 1;
  const tools = await import("/scripts/dev/scene-tools.js");
  const { default: run } = await import(`/scripts/dev/scenes/${name}.js`);
  return run(tools);
}, scene);
console.log(JSON.stringify(result, null, 2) ?? "", `\nPictures: ${folder}`);
if (errors.size) console.log("In the console:", [...errors].slice(0, 4).join("\n"));
await close();
