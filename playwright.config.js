import { defineConfig } from "@playwright/test";

const PORT = 4173;

export default defineConfig({
  projects: [
    { name: "game", testDir: "tests/e2e" }, // the source, through the Vite server
    { name: "built", testDir: "tests/built" }, // the finished game in dist/: run "npm run build" first
    {
      name: "firefox", // the finished game again, in the other kind of browser
      testDir: "tests/built",
      testMatch: "scenery.spec.js",
      use: {
        browserName: "firefox",
        launchOptions: { args: [], firefoxUserPrefs: { "webgl.force-enabled": true } },
      },
    },
  ],
  timeout: process.env.CI ? 360_000 : 240_000, // the tests draw without a graphics card
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0, // the streets are different every time
  fullyParallel: false,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 0.25, // small pictures: without a graphics card a full one takes seconds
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
