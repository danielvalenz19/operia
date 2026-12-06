import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
    launchOptions: process.env.OPERIA_CHROMIUM_PATH ? { executablePath: process.env.OPERIA_CHROMIUM_PATH } : undefined,
  },
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3000/api/v1/health",
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
