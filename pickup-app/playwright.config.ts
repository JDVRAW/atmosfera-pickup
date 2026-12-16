import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PORT = 3211;
// Every run starts from a clean demo database.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "atmosfera-e2e-"));
const systemChromium = "/opt/pw-browsers/chromium";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices["iPhone 14"],
    browserName: "chromium",
    launchOptions: fs.existsSync(systemChromium) && !fs.statSync(systemChromium).isDirectory() ? { executablePath: systemChromium } : {},
    reducedMotion: "reduce",
  },
  webServer: {
    // E2E_SKIP_BUILD=1 reuses the last production build while iterating on tests.
    command: `${process.env.E2E_SKIP_BUILD ? "" : "npm run build && "}npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/bootstrap`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: { ATMOSFERA_DATA_DIR: dataDir, SESSION_SECRET: "e2e-secret" },
  },
});
