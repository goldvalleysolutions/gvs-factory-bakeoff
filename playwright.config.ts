import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  reporter: [["list"]],
  use: { baseURL, screenshot: "only-on-failure", trace: "retain-on-failure" },
  // Mobile project is pending: see "Known deviation" under Tests in docs/architecture-standards.md.
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "npm run build && npm run start",
        url: baseURL,
        timeout: 180_000,
        reuseExistingServer: true,
        env: { TEST_HOOKS: "1", DATABASE_PATH: "./data/e2e.db" },
      },
});
