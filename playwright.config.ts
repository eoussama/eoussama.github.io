import process from "node:process";
import { defineConfig, devices } from "@playwright/test";



/*
 * The end-to-end tests (tests/e2e): the built site, served as it is published, in
 * Chromium on a desktop and on a phone. They run against `astro preview` of dist/, the
 * only place the site's security policy exists (lib/csp.ts writes it into the built
 * pages), so the site has to be built first: `pnpm check` builds before it tests, and on
 * its own, `pnpm build && pnpm test:e2e`. Motion is reduced, so no entrance plays and
 * every state the tests wait for is reached at once; it is what the site is built to
 * honor anyway.
 */

const PORT = 4329;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    reducedMotion: "reduce",
    // A failure is run again in CI, and traced then.
    trace: "on-first-retry",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    // Alongside any preview already open while writing, which Astro would otherwise
    // refuse to start beside, and leaves that one as it is.
    command: `pnpm exec astro preview --port ${PORT} --ignore-lock`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
