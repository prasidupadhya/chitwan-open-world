import { defineConfig } from "@playwright/test";

const PORT = 4173;

export default defineConfig({
  projects: [
    { name: "game", testDir: "tests/e2e" }, // the source, through the Vite server
    { name: "built", testDir: "tests/built" }, // the finished game in dist/: run "npm run build" first
  ],
  timeout: 240_000, // the tests draw without a graphics card
  workers: 3,
  fullyParallel: false,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 720 },
    launchOptions: {
      args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    },
    trace: "off",
  },
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
