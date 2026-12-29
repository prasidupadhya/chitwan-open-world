// Works out once where the car bodies open behind the windows and stores it in public/models/vehicle-windows.bin.
// Run it after changing public/models/vehicles.bin:  node scripts/vehicles/window-openings.js
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const ROOT = path.resolve(import.meta.dirname, "../..");
const FILE = path.join(ROOT, "public/models/vehicle-windows.bin");

const server = await createServer({ root: ROOT, server: { port: 0, hmr: false }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage();
await page.route("**/empty", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
await page.goto(`${server.resolvedUrls.local[0]}empty`);
// without the stored file the game works the openings out by itself and writes down what it did
const parts = await page.evaluate(async () => {
  await import("/src/world/streetLamps.js");
  const { makeVehicle } = await import("/src/vehicles/makeVehicle.js");
  const { loadVehicles } = await import("/src/vehicles/carBodies.js");
  const { cutLog } = await import("/src/vehicles/vehicleParts.js");
  await loadVehicles();
  for (const kind of ["hatch", "sedan", "suv", "ev", "micro"]) makeVehicle(kind, 3);
  return cutLog;
});
await browser.close();
await server.close();

const header = {};
const data = [];
let at = 0;
for (const [name, { n, i, mids, out }] of Object.entries(parts)) {
  const numbers = Uint16Array.from([...mids, ...out]);
  header[name] = [n, i, at, mids.length / 2, out.length];
  data.push(Buffer.from(numbers.buffer));
  at += numbers.byteLength;
}
const text = Buffer.from(JSON.stringify(header));
const padded = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]);
const length = Buffer.alloc(4);
length.writeUInt32LE(padded.length);
const file = Buffer.concat([length, padded, ...data]);
const same = fs.existsSync(FILE) && fs.readFileSync(FILE).equals(file);
fs.writeFileSync(FILE, file);
console.log(`${Object.keys(header).length} parts, ${file.length} bytes${same ? ", unchanged" : ""}`);
