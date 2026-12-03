import { describe, expect, it } from "vitest";

import { keepFrom } from "~/lib/tail";



describe("keepFrom", () => {
  it("keeps a word of at most 14 letters whole, and cuts one of 15", () => {
    expect(keepFrom("documentations")).toBe(0);
    expect(keepFrom("documentationss")).toBe(7);
  });

  it("keeps the last 8 letters of a long word with nowhere to break", () => {
    expect(keepFrom("abcdefghijklmnopqrstuvwxyz")).toBe(18);
  });

  it("breaks after a hyphen, dot, slash, question mark, equals sign or ampersand", () => {
    expect(keepFrom("abcdefgh-ijklmnopq")).toBe(9);
    expect(keepFrom("abcdefgh.ijklmnopq")).toBe(9);
    expect(keepFrom("abcdefgh/ijklmnopq")).toBe(9);
    expect(keepFrom("abcdefgh?ijklmnopq")).toBe(9);
    expect(keepFrom("abcdefgh=ijklmnopq")).toBe(9);
    expect(keepFrom("abcdefgh&ijklmnopq")).toBe(9);
  });

  it("does not break after a letter, digit or other mark", () => {
    expect(keepFrom("abcdefgh_ijklmnopq")).toBe(10);
    expect(keepFrom("abcdefgh#ijklmnopq")).toBe(10);
    expect(keepFrom("abcdefgh123ijklmnopq")).toBe(12);
  });

  it("breaks where at most 14 letters follow, and not where 15 do", () => {
    expect(keepFrom("abcde-fghijklmnopqrs")).toBe(6);
    expect(keepFrom("abcd-efghijklmnopqrs")).toBe(12);
  });

  it("breaks where at least 3 letters follow, and not where 2 do", () => {
    expect(keepFrom("abcdefghijklmnop-qrs")).toBe(17);
    expect(keepFrom("abcdefghijklmnopq-rs")).toBe(12);
  });

  it("breaks at the first place that keeps few enough letters", () => {
    expect(keepFrom("github.com/eoussama/portfolio")).toBe(20);
    expect(keepFrom("abcdefgh.ijklmn/opqrst")).toBe(9);
  });

  it("keeps a word of the given length whole, and cuts a longer one to fit it", () => {
    expect(keepFrom("abcdefghij", 10)).toBe(0);
    expect(keepFrom("abcdefghijk", 10)).toBe(3);
    expect(keepFrom("abc-defghijkl", 9)).toBe(4);
    expect(keepFrom("abc-defghijkl", 8)).toBe(5);
  });
});
