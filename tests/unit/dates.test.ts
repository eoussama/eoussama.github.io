import { beforeEach, describe, expect, it, vi } from "vitest";

import { formatDate, formatSpan } from "~/lib/dates";



/*
 * Ten hours behind UTC, where a date that starts at midnight UTC is still the day
 * before: what the dates are written in must be UTC, wherever the site is built.
 */
beforeEach(() => {
  vi.stubEnv("TZ", "Pacific/Honolulu");
});

describe("formatDate", () => {
  it("is tested where the local day differs from UTC's", () => {
    expect(new Date("2026-11-11").getDate()).toBe(10);
  });

  it("writes a date out in English, as written in Britain", () => {
    expect(formatDate(new Date("2026-11-11"), "en")).toBe("11 November 2026");
  });

  it("writes a date out in French, Spanish and Italian", () => {
    expect(formatDate(new Date("2026-11-11"), "fr")).toBe("11 novembre 2026");
    expect(formatDate(new Date("2026-11-11"), "es")).toBe("11 de noviembre de 2026");
    expect(formatDate(new Date("2026-11-11"), "it")).toBe("11 novembre 2026");
  });

  it("writes a date out in Japanese", () => {
    expect(formatDate(new Date("2026-11-11"), "ja")).toBe("2026年11月11日");
  });

  it("writes a date out in Arabic and Darija as in Morocco, with its month names", () => {
    expect(formatDate(new Date("2026-11-11"), "ar")).toBe("11 نونبر 2026");
    expect(formatDate(new Date("2026-11-11"), "ary")).toBe("11 نونبر 2026");
  });
});

describe("formatSpan", () => {
  it("writes two dates out as one span", () => {
    expect(formatSpan("2021-03-14", "2026-11-08", "en")).toBe("14 March 2021 – 8 November 2026");
    expect(formatSpan("2021-03-14", "2026-11-08", "fr")).toBe("14 mars 2021 – 8 novembre 2026");
    expect(formatSpan("2021-03-14", "2026-11-08", "es")).toBe("14 de marzo de 2021 – 8 de noviembre de 2026");
    expect(formatSpan("2021-03-14", "2026-11-08", "it")).toBe("14 marzo 2021 – 08 novembre 2026");
    expect(formatSpan("2021-03-14", "2026-11-08", "ar")).toBe("14 مارس 2021 – 8 نونبر 2026");
    expect(formatSpan("2021-03-14", "2026-11-08", "ary")).toBe("14 مارس 2021 – 8 نونبر 2026");
  });

  it("writes the year once when both dates share it", () => {
    expect(formatSpan("2026-07-21", "2026-11-11", "en")).toBe("21 July – 11 November 2026");
    expect(formatSpan("2026-07-21", "2026-11-11", "fr")).toBe("21 juillet – 11 novembre 2026");
  });

  it("writes a Japanese span as two dates spelled out, not in figures", () => {
    expect(formatSpan("2021-03-14", "2026-11-08", "ja")).toBe("2021年3月14日～2026年11月8日");
    expect(formatSpan("2026-07-21", "2026-11-11", "ja")).toBe("2026年7月21日～2026年11月11日");
  });
});
