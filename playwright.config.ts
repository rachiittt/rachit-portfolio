import { defineConfig } from "@playwright/test";

/** Uses the Chrome already on the machine, against a production build. */
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60_000,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3100", channel: "chrome", launchOptions: { args: ["--disk-cache-size=1", "--disable-component-update", "--disable-background-networking"] } },
  webServer: process.env.BASE_URL ? undefined : { command: "npm run start -- -p 3100", port: 3100, reuseExistingServer: true },
});
