import { defineConfig } from "@playwright/test";

/** GitHub's machines have no graphics card. `CI=1 npm run test:e2e` gives the same conditions anywhere. */
const ci = !!process.env.CI;
const args = ["--disk-cache-size=1", "--disable-component-update", "--disable-background-networking"];

/** Uses the Chrome already on the machine, against a production build. */
export default defineConfig({
  testDir: "tests/e2e",
  workers: Number(process.env.WORKERS ?? 1),
  // Every test opens its own pages, so they can be shared out one by one between machines.
  fullyParallel: true,
  forbidOnly: ci,
  // The processor draws the liquid there, a few frames a second, so the same steps take longer.
  timeout: ci ? 240_000 : 60_000,
  expect: { timeout: ci ? 20_000 : 5_000 },
  reporter: ci ? [["list"], ["github"], ["html", { open: "never" }], ["json", { outputFile: "test-results/results.json" }]] : "list",
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3100",
    channel: "chrome",
    // Half the pixels for the same page: sizes, breakpoints and the liquid itself stay as they are.
    deviceScaleFactor: ci ? 0.5 : 1,
    screenshot: ci ? "only-on-failure" : "off",
    trace: ci ? "retain-on-failure" : "off",
    launchOptions: { args: ci ? [...args, "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : args },
  },
  webServer: process.env.BASE_URL ? undefined : { command: "npm run start -- -p 3100", port: 3100, reuseExistingServer: !ci },
});
