import type { Lang } from "~/i18n/langs";

import { describe, expect, it } from "vitest";

import { DEFAULT_LANG, HELLO_ORDER, LANG_NAMES, langInfo, LANGS } from "~/i18n/langs";



const CODES = LANGS.map(lang => lang.code);

describe("the languages", () => {
  it("lists the languages in the language menu's order", () => {
    expect(CODES).toEqual(["ar", "ary", "en", "fr", "es", "it", "ja"]);
  });

  it("names each language in itself", () => {
    expect(LANGS.map(lang => lang.name)).toEqual(["العربية", "الدارجة", "English", "Français", "Español", "Italiano", "日本語"]);
  });

  it("labels each language with its code in capitals", () => {
    expect(LANGS.map(lang => lang.short)).toEqual(CODES.map(code => code.toUpperCase()));
  });

  it("writes Arabic and Darija right to left, and the others left to right", () => {
    expect(LANGS.map(lang => lang.dir)).toEqual(["rtl", "rtl", "ltr", "ltr", "ltr", "ltr", "ltr"]);
  });

  it("greets in each language", () => {
    expect(LANGS.map(lang => lang.hello)).toEqual(["مرحبا!", "سلام!", "Hi!", "Salut !", "¡Hola!", "Ciao!", "やあ！"]);
  });
});

describe("the names each language goes by", () => {
  it("names every language, and no other", () => {
    expect(Object.keys(LANG_NAMES).sort()).toEqual([...CODES].sort());
  });

  it("finds each language by its own name and by its English, French, Spanish, Italian and Japanese ones", () => {
    const names: Record<Lang, string[]> = {
      ar: ["العربية", "Arabic", "Arabe", "Árabe", "Arabo", "アラビア語"],
      ary: ["الدارجة", "Darija", "arabe marocain", "árabe marroquí", "arabo marocchino", "モロッコ・アラビア語"],
      en: ["English", "Anglais", "Inglés", "Inglese", "英語", "الإنجليزية"],
      fr: ["Français", "French", "Francés", "Francese", "フランス語", "الفرنسية"],
      es: ["Español", "Spanish", "Espagnol", "Spagnolo", "スペイン語", "الإسبانية"],
      it: ["Italiano", "Italian", "Italien", "イタリア語", "الإيطالية"],
      ja: ["日本語", "Japanese", "Japonais", "Japonés", "Giapponese", "اليابانية"],
    };

    for (const code of CODES) {
      for (const name of names[code]) {
        expect(LANG_NAMES[code]).toContain(name);
      }
    }
  });
});

describe("the default language", () => {
  it("is English", () => {
    expect(DEFAULT_LANG).toBe("en");
  });
});

describe("the order of the greetings", () => {
  it("greets in English first, then the other languages of Europe, Japanese, Arabic and Darija", () => {
    expect(HELLO_ORDER).toEqual(["en", "fr", "es", "it", "ja", "ar", "ary"]);
  });

  it("greets in every language once", () => {
    expect([...HELLO_ORDER].sort()).toEqual([...CODES].sort());
  });
});

describe("langInfo", () => {
  it("gives each language's own details", () => {
    for (const lang of LANGS) {
      expect(langInfo(lang.code)).toBe(lang);
    }
  });

  it("gives English's details for a language the site does not have", () => {
    expect(langInfo("de" as Lang)).toBe(LANGS[2]);
    expect(langInfo("de" as Lang).code).toBe("en");
  });
});
