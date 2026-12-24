import { defineConfig } from "vite";
import { gameAssets } from "./scripts/build/game-assets.js";
import { htmlParts } from "./scripts/build/html-parts.js";

export default defineConfig(({ command }) => ({
  base: "./",
  plugins: [htmlParts(), gameAssets()],
  server: { port: 8000 },
  preview: { port: 8000 },
  // true in the finished game: the large files in public/ are packed there (scripts/build/pack-binary.js)
  define: { "globalThis.__PACKED__": JSON.stringify(command === "build") },
  build: {
    target: "es2022",
    copyPublicDir: false, // game-assets.js copies them, packed
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
    modulePreload: { polyfill: false },
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: "three", test: /node_modules[\\/]three/ }] } } },
  },
}));
