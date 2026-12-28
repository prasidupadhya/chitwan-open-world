// Puts the parts of the page in src/html where index.html says <!-- include name.html -->.
import fs from "node:fs";
import path from "node:path";

const PARTS = path.resolve(import.meta.dirname, "../../src/html");

export const joinParts = (html) =>
  html.replace(/<!-- include ([\w-]+\.html) -->/g, (_, name) => fs.readFileSync(path.join(PARTS, name), "utf8").trim());

export const htmlParts = () => ({
  name: "html-parts",
  transformIndexHtml: { order: "pre", handler: joinParts },
  configureServer(server) {
    server.watcher.add(PARTS);
    server.watcher.on("change", (file) => file.startsWith(PARTS) && server.ws.send({ type: "full-reload" }));
  },
});
