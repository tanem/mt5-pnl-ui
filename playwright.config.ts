import { defineConfig } from "@playwright/test";

// Not Vite's default port, so a preview that is open there is left alone.
const PORT = 4187;
const BASE_URL = `http://localhost:${PORT}/mt5-pnl-ui/`;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  outputDir: "verify-results/traces",
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "verify-results/report" }],
  ],
  projects: [
    {
      name: "chromium",
      testIgnore: "**/screenshot.spec.ts",
      use: { browserName: "chromium" },
    },
    // views.spec.ts only takes screenshots to look at, so one browser will do.
    {
      name: "firefox",
      testIgnore: ["**/screenshot.spec.ts", "**/views.spec.ts"],
      use: { browserName: "firefox" },
    },
    {
      name: "webkit",
      testIgnore: ["**/screenshot.spec.ts", "**/views.spec.ts"],
      use: { browserName: "webkit" },
    },
    // Not a test: regenerates docs/screenshot.png (npm run screenshot).
    // Writes elsewhere, so that it leaves the results of npm run verify alone.
    {
      name: "screenshot",
      testMatch: "**/screenshot.spec.ts",
      outputDir: "test-results",
    },
  ],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `node scripts/build-e2e-fixture.mjs && npm run build && npm run preview -- --port ${PORT} --strictPort`,
    // Shows why a build failed.
    stdout: "pipe",
    // Waits for this command's own server. Polling the URL would also accept
    // one from another checkout, which serves a different build.
    wait: { stdout: /Local/ },
  },
});
