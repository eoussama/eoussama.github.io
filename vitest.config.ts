import process from "node:process";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";



/*
 * The unit tests (tests/unit), and the content test that holds the posts to account
 * (tests/content.test.ts). Astro's own Vite config is left out on purpose: loading it
 * would run the site's integrations; the tests need only its two aliases, the `~` it
 * resolves to src, and its content collections, which a stand-in serves from what each
 * test says they hold (tests/stubs/astro-content.ts).
 *
 * Coverage counts every file of the site's logic, a file no test imports included, at
 * 100% of its lines, branches, functions and statements: what is built (src/lib), its
 * words (src/i18n), the tools (tools), and the browser's logic kept apart from the page
 * it runs in (src/scripts' random-pick, chart-data and once). The rest of the browser's
 * code is the end-to-end tests' (tests/e2e, playwright.config.ts).
 */

const src = fileURLToPath(new URL("./src", import.meta.url));

// Every test runs in one time zone, ten hours behind UTC, whatever the machine's: set
// here, before any test starts, it holds in every way the tests are run, the mutation
// tests' included (tests/unit/dates.test.ts relies on it).
process.env.TZ = "Pacific/Honolulu";

export default defineConfig({
  resolve: {
    alias: {
      "~": src,
      "astro:content": fileURLToPath(new URL("./tests/stubs/astro-content.ts", import.meta.url)),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/content.test.ts"],
    environment: "node",
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.ts", "src/i18n/**/*.ts", "tools/**/*.ts", "src/scripts/random-pick.ts", "src/scripts/chart-data.ts", "src/scripts/once.ts"],
      reporter: ["text", "html", "json-summary"],
      thresholds: { 100: true },
    },
  },
});
