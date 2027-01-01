import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
const BUILT = { testDir: "tests/built" };
const PHONE = ["scenery.spec.js", "mobile.spec.js"];
const plain = { launchOptions: { args: [] } }; // the switches below are for Chromium only
const firefox = (settings) => ({
  browserName: "firefox",
  headless: !process.env.CI, // on Linux it has WebGL only with a screen
  launchOptions: { args: [], firefoxUserPrefs: { "webgl.force-enabled": true, ...settings } }, // also when it draws without a graphics card
});

export default defineConfig({
  projects: [
    { name: "game", testDir: "tests/e2e" }, // the source, through the Vite server
    { name: "built", testDir: "tests/built" }, // the finished game in dist/: run "npm run build" first
    // the finished game again, on every other browser engine and on phones. Edge, Opera and Samsung Internet are Chromium inside
    { ...BUILT, name: "firefox", testIgnore: "mobile.spec.js", use: firefox() },
    // like LibreWolf and Tor: a page that reads a picture gets noise, and only half of the graphics card
    { ...BUILT, name: "private", testMatch: "scenery.spec.js", use: firefox({ "privacy.resistFingerprinting": true }) },
    { ...BUILT, name: "safari", testIgnore: "mobile.spec.js", use: { ...plain, browserName: "webkit" } },
    { ...BUILT, name: "iphone", testMatch: PHONE, use: { ...devices["iPhone 15 landscape"], ...plain } },
    { ...BUILT, name: "android", testMatch: PHONE, use: { ...devices["Pixel 7 landscape"], deviceScaleFactor: 0.5 } },
  ],
  timeout: process.env.CI ? 360_000 : 240_000, // the tests draw without a graphics card
  globalTimeout: process.env.CI ? 25 * 60_000 : 0, // stops before the CI job does: then there is still a report
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0, // the streets are different every time
  fullyParallel: false,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 0.25, // small pictures: without a graphics card a full one takes seconds
    launchOptions: {
      args: [
        "--autoplay-policy=no-user-gesture-required",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--ignore-gpu-blocklist",
      ],
    },
    trace: "off",
  },
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
