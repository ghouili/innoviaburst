import { defineConfig } from "@playwright/test";

/**
 * V2.1 regression suite. It runs against the production build (`npm run build`) served by
 * scripts/preview-server.mjs, which mirrors nginx (redirects, real 404s), so what is tested is
 * what ships.
 *
 *   npm run build && npm run test:e2e
 *   BASE_URL=http://localhost:4180 npm run test:e2e     # against a server that is already running
 *
 * WebGL runs on SwiftShader (software), so the sculpture renders in CI without a GPU. Pixel
 * snapshots are deliberately not used: fonts and software rendering differ between Windows and
 * Linux. Tests assert geometry, state and DOM instead.
 *
 * Port 5055 is the preview server's default. Do not use 5060: Chrome and Node fetch refuse it
 * (SIP port, net::ERR_UNSAFE_PORT).
 */
const PORT = Number(process.env.PREVIEW_PORT || 5055);
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  // WebGL on SwiftShader is CPU-heavy. On CI one worker: with two, the browsers starved each other of CPU and
  // timing-sensitive tests (pause motion, eased chapter moves) needed retries (runs 48512971733, 48525800209).
  workers: process.env.CI ? 1 : Number(process.env.PW_WORKERS || 2),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    launchOptions: {
      executablePath: process.env.PW_EXECUTABLE || undefined,
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    },
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "node scripts/preview-server.mjs",
        env: { PREVIEW_PORT: String(PORT) },
        url: `${BASE_URL}/en/`,
        reuseExistingServer: true,
        timeout: 30_000,
      },
});
