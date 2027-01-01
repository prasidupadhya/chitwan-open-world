import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
const SOFTWARE = [
  "--autoplay-policy=no-user-gesture-required",
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
];
const BUILT = { testDir: "tests/built" };
const PHONE = ["scenery.spec.js", "mobile.spec.js", "blocked-browser.spec.js"];
// One window at a time on GitHub: Firefox stands still while another one covers it, and the graphics chip of the Macs hangs
// when two draw at once
const ALONE = { ...BUILT, workers: process.env.CI ? 1 : undefined };
const plain = { launchOptions: { args: [] } }; // the switches below are for Chromium only
// Windows draws with Direct3D, which translates every shader in its own way. WARP is the same without a graphics card
const windows = (channel) => ({
  channel,
  launchOptions: {
    args: ["--autoplay-policy=no-user-gesture-required", "--use-angle=d3d11-warp", "--ignore-gpu-blocklist"],
  },
});
const firefox = (settings) => ({
  browserName: "firefox",
  headless: !process.env.CI, // on Linux it has WebGL only with a screen
  launchOptions: { args: [], firefoxUserPrefs: { "webgl.force-enabled": true, ...settings } }, // also when it draws without a graphics card
});

export default defineConfig({
  projects: [
    { name: "game", testDir: "tests/e2e" }, // the source, through the Vite server
    { name: "built", testDir: "tests/built" }, // the finished game in dist/: run "npm run build" first
    // the finished game again, on every other browser engine and on phones. Samsung Internet and Vivaldi are Chromium inside
    { ...ALONE, name: "firefox", testIgnore: "mobile.spec.js", use: firefox() },
    // like LibreWolf and Tor: a page that reads a picture gets noise, and only half of the graphics card
    { ...ALONE, name: "private", testMatch: "scenery.spec.js", use: firefox({ "privacy.resistFingerprinting": true }) },
    // what most people play in
    { ...BUILT, name: "chrome-windows", testIgnore: "mobile.spec.js", use: windows("chrome") },
    { ...BUILT, name: "edge-windows", testIgnore: "mobile.spec.js", use: windows("msedge") },
    // any other browser made of Chromium, like Brave, Opera or an old Chrome: BROWSER=/usr/bin/brave-browser
    {
      ...BUILT,
      name: "other",
      testMatch: ["scenery.spec.js", "blocked-browser.spec.js"],
      use: { launchOptions: { args: SOFTWARE, executablePath: process.env.BROWSER } },
    },
    { ...ALONE, name: "safari", testIgnore: "mobile.spec.js", use: { ...plain, browserName: "webkit" } },
    { ...ALONE, name: "iphone", testMatch: PHONE, use: { ...devices["iPhone 15 landscape"], ...plain } },
    { ...ALONE, name: "ipad", testMatch: PHONE, use: { ...devices["iPad Pro 11 landscape"], ...plain } },
    { ...BUILT, name: "android", testMatch: PHONE, use: { ...devices["Pixel 7 landscape"], deviceScaleFactor: 0.5 } },
    { name: "live", testDir: "tests/live" }, // the game on the internet, after it was published
  ],
  timeout: process.env.CI ? 360_000 : 240_000, // the tests draw without a graphics card
  globalTimeout: process.env.CI ? 25 * 60_000 : 0, // stops before the CI job does: then there is still a report
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0, // with the second try comes a report
  failOnFlakyTests: !!process.env.CI, // but what works only the second time is a mistake, too
  fullyParallel: false,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 0.25, // small pictures: without a graphics card a full one takes seconds
    launchOptions: { args: SOFTWARE },
    trace: "off",
  },
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
