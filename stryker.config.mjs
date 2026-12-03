import vitest from "./vitest.config.ts";



/*
 * The mutation tests: run by hand after a task (pnpm test:mutation), not in pnpm check,
 * as they take a while. Each mutant is a small change to the site's logic (a flipped
 * condition, an emptied string, a removed call), and each should make a unit test fail.
 * They change the same files coverage counts (vitest.config.ts), so the two can't drift
 * apart. The report is reports/mutation/index.html.
 */

/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
export default {
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"],
  vitest: {
    configFile: "vitest.config.ts",
  },
  mutate: vitest.test.coverage.include,
  coverageAnalysis: "perTest",
  reporters: ["clear-text", "progress", "html", "json"],
  htmlReporter: {
    fileName: "reports/mutation/index.html",
  },
  jsonReporter: {
    fileName: "reports/mutation/mutation.json",
  },
  thresholds: {
    high: 100,
    low: 90,
    break: null,
  },
  tempDirName: ".stryker-tmp",
  cleanTempDir: "always",
};
