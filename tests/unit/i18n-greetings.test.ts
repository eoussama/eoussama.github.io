import { describe, expect, it } from "vitest";

import { DAY, EID } from "~/i18n/greetings";
import { LANGS } from "~/i18n/langs";



const CODES = LANGS.map(lang => lang.code).sort();

/** A greeting's end: an exclamation mark, full-width in Japanese. */
const EXCLAIMED = /[!！]$/u;

describe("the greetings on the days of Eid", () => {
  it("greets in every language, and no other", () => {
    expect(Object.keys(EID).sort()).toEqual(CODES);
  });

  it("greets each language with an exclamation", () => {
    for (const greeting of Object.values(EID)) {
      expect(greeting).toMatch(EXCLAIMED);
      expect(greeting.length).toBeGreaterThan(1);
    }
  });

  it("wishes a blessed Eid", () => {
    expect(EID.en).toBe("Eid Mubarak!");
    expect(EID.fr).toBe("Aïd Moubarak !");
    expect(EID.ar).toBe("عيد مبارك!");
  });
});

describe("the greetings by the time of day", () => {
  it("greets in every language, and no other", () => {
    expect(Object.keys(DAY).sort()).toEqual(CODES);
  });

  it("greets each language three ways, each with an exclamation", () => {
    for (const greetings of Object.values(DAY)) {
      expect(greetings).toHaveLength(3);

      for (const greeting of greetings) {
        expect(greeting).toMatch(EXCLAIMED);
        expect(greeting.length).toBeGreaterThan(1);
      }
    }
  });

  it("greets in the morning, the afternoon and the evening, in that order", () => {
    expect(DAY.en).toEqual(["Good morning!", "Good afternoon!", "Good evening!"]);
    expect(DAY.ja).toEqual(["おはよう！", "こんにちは！", "こんばんは！"]);
  });

  it("says good evening in the evening in every language", () => {
    expect(DAY.fr[2]).toBe("Bonsoir !");
    expect(DAY.es[2]).toBe("¡Buenas noches!");
    expect(DAY.it[2]).toBe("Buonasera!");
    expect(DAY.ar[2]).toBe("مساء الخير!");
    expect(DAY.ary[2]).toBe("مسا الخير!");
  });
});
