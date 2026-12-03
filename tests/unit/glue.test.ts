import { describe, expect, it } from "vitest";

import { short } from "~/lib/glue";



/** Twenty-two characters: the most a short link holds. */
const LONGEST = "the Astro content docs";

/**
 * A link's text, 21 plain letters with one character among them, so the link is short
 * when that character counts once and long when it counts twice.
 *
 * @param char - The character
 * @returns The text
 */
function around(char: string): string {
  return `${"a".repeat(10)}${char}${"a".repeat(11)}`;
}

describe("short", () => {
  it("reads a text of at most 22 characters as short, and one more as long", () => {
    expect(LONGEST).toHaveLength(22);
    expect(short(LONGEST)).toBe(true);
    expect(short(`${LONGEST}.`)).toBe(false);
    expect(short("docs")).toBe(true);
  });

  it("counts the text a reader sees, not the markup around it", () => {
    expect(short(`<a href="https://docs.astro.build/en/guides/content-collections/">${LONGEST}</a>`)).toBe(true);
    expect(short(`<a href="/x/"><code>astro</code> <em>content</em> docs</a>`)).toBe(true);
    expect(short(`<a href="/x/"><code>${LONGEST}</code>.</a>`)).toBe(false);
  });

  it("leaves out every part only a screen reader hears", () => {
    expect(short(`<a href="/x/">${LONGEST}<span class="sr-only"> (opens in a new tab)</span></a>`)).toBe(true);
    expect(short(`<a href="/x/">${LONGEST}<span class="sr"> (opens in a new tab)</span></a>`)).toBe(true);
    expect(short(`${LONGEST}<span class="sr-only"> one</span><span class="sr-only"> two</span>`)).toBe(true);
  });

  it("counts a span a reader sees", () => {
    expect(short(`${LONGEST}<span class="note">!</span>`)).toBe(false);
  });

  it("leaves out the spaces around the text", () => {
    expect(short(`  ${LONGEST}  `)).toBe(true);
    expect(short(`\n\t${LONGEST}\n`)).toBe(true);
  });

  it("counts a Chinese or Japanese character twice", () => {
    expect(short("ab日本語のドキュメント")).toBe(true);
    expect(short("abc日本語のドキュメント")).toBe(false);
    expect(short("日本語のドキュメントです")).toBe(false);
  });

  it("counts a full-width character twice", () => {
    expect(short("ＡＢＣＤＥＦＧＨＩＪＫ")).toBe(true);
    expect(short("ＡＢＣＤＥＦＧＨＩＪＫＬ")).toBe(false);
  });

  it("counts the first and last character of each wide range twice, and those just outside them once", () => {
    expect(short(around("　"))).toBe(false);
    expect(short(around("鿿"))).toBe(false);
    expect(short(around("＀"))).toBe(false);
    expect(short(around("￯"))).toBe(false);
    expect(short(around("⿿"))).toBe(true);
    expect(short(around("ꀀ"))).toBe(true);
    expect(short(around("﻿"))).toBe(true);
    expect(short(around("￰"))).toBe(true);
  });

  it("counts a character drawn from two code units once", () => {
    expect(short(`${"a".repeat(21)}😀`)).toBe(true);
    expect(short(`${"a".repeat(22)}😀`)).toBe(false);
  });
});
