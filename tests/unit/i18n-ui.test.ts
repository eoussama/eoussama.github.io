import type { Lang } from "~/i18n/langs";
import type { UI } from "~/i18n/ui";

import { describe, expect, it } from "vitest";

import { LANGS } from "~/i18n/langs";
import { ui } from "~/i18n/ui";

import manifest from "../../archive/versions.json";



const CODES = LANGS.map(lang => lang.code);
const EN = ui("en");

/** The strings left empty on purpose: Japanese says "my CV" before its verb, not after. */
const EMPTY: Partial<Record<Lang, string[]>> = { ja: ["cvPre"] };

/** The strings in which a page puts what was searched for (%), or how many are shown of how many. */
const FILLED = { "%": ["noMatchQ", "palNone", "palFailed"], "{shown}": ["shownOf"], "{all}": ["shownOf"] } as const;

/** The groups of names, keyed by what they name. */
const GROUPS = ["access", "kinds", "types", "tagNames"] as const;

/**
 * Each of a language's strings with where it is: "key" or "key.name" for a group's.
 *
 * @param strings - The language's strings
 * @returns The strings, each with its place
 */
function texts(strings: UI): [string, unknown][] {
  return Object.entries(strings).flatMap(([key, value]): [string, unknown][] => (
    typeof value === "object" ? Object.entries(value).map(([name, text]) => [`${key}.${name}`, text]) : [[key, value]]
  ));
}

describe("ui", () => {
  it("gives each language its own strings", () => {
    expect(ui("en").skip).toBe("Skip to the content");
    expect(ui("ar").name).toBe("أسامة الصمدي");
    expect(new Set(CODES.map(code => ui(code).skip)).size).toBe(CODES.length);
  });

  it("gives a language the same strings each time", () => {
    for (const code of CODES) {
      expect(ui(code)).toBe(ui(code));
    }
  });
});

describe("every language", () => {
  it("has every string English has, and no other", () => {
    for (const code of CODES) {
      expect(Object.keys(ui(code)).sort()).toEqual(Object.keys(EN).sort());
    }
  });

  it("has each string in English's form: text, a group of names, or a function", () => {
    for (const code of CODES) {
      const strings = ui(code);

      for (const key of Object.keys(EN) as (keyof UI)[]) {
        expect(typeof strings[key], `${code}.${key}`).toBe(typeof EN[key]);
      }
    }
  });

  it("names every access, kind, type and tag English names", () => {
    for (const code of CODES) {
      for (const group of GROUPS) {
        expect(Object.keys(ui(code)[group]).sort(), `${code}.${group}`).toEqual(Object.keys(EN[group]).sort());
      }
    }
  });

  it("titles every version of the archive but in English, which keeps the archive's own titles", () => {
    const archived = manifest.map(entry => entry.version).sort();

    expect(EN.versionTitles).toEqual({});

    for (const code of CODES.filter(code => code !== "en")) {
      expect(Object.keys(ui(code).versionTitles).sort(), code).toEqual(archived);
    }
  });

  it("leaves no string empty but those meant to be", () => {
    for (const code of CODES) {
      const empty = EMPTY[code] ?? [];

      for (const [key, text] of texts(ui(code))) {
        if (typeof text === "string") {
          expect(text === "", `${code}.${key}`).toBe(empty.includes(key));
        }
      }
    }

    expect(ui("ja").cvPre).toBe("");
  });

  it("keeps the marks a page fills in", () => {
    for (const code of CODES) {
      const strings = ui(code);

      for (const [mark, keys] of Object.entries(FILLED)) {
        for (const key of keys) {
          expect(strings[key], `${code}.${key}`).toContain(mark);
        }
      }
    }
  });
});

describe("the strings in English", () => {
  const t = ui("en");

  it("says since and until a date", () => {
    expect(t.since("3 May 2024")).toBe("Since 3 May 2024");
    expect(t.until("3 May 2024")).toBe("Until 3 May 2024");
  });

  it("counts in the singular for one, and the plural otherwise", () => {
    expect([0, 1, 2].map(t.readTime)).toEqual(["0 minutes", "1 minute", "2 minutes"]);
    expect([0, 1, 2].map(t.allWorks)).toEqual(["All 0 works", "1 work", "All 2 works"]);
    expect([0, 1, 2].map(t.allWritings)).toEqual(["All 0 writings", "1 writing", "All 2 writings"]);
    expect([1, 2].map(t.searchWorks)).toEqual(["Search 1 work", "Search 2 works"]);
    expect([1, 2].map(t.searchWritings)).toEqual(["Search 1 writing", "Search 2 writings"]);
    expect([0, 1, 2].map(t.nProjects)).toEqual(["0 projects", "1 project", "2 projects"]);
    expect([0, 1, 2].map(t.nPosts)).toEqual(["0 posts", "1 post", "2 posts"]);
    expect(t.showAll(12)).toBe("Show all 12");
  });
});

describe("the strings in Arabic", () => {
  const t = ui("ar");

  it("says since and until a date", () => {
    expect(t.since("3 ماي 2024")).toBe("منذ 3 ماي 2024");
    expect(t.until("3 ماي 2024")).toBe("حتى 3 ماي 2024");
  });

  it("counts minutes in the singular, the dual, the plural up to ten, and the singular past it", () => {
    expect([1, 2, 3, 10, 11, 100].map(t.readTime)).toEqual(["دقيقة واحدة", "دقيقتان", "3 دقائق", "10 دقائق", "11 دقيقة", "100 دقيقة"]);
  });

  it("counts projects and posts by the last two digits: the plural from 3 to 10, the accusative from 11 to 99, the singular otherwise", () => {
    const ns = [0, 1, 2, 3, 10, 11, 99, 100, 101, 102, 103, 110, 111];

    expect(ns.map(t.nProjects)).toEqual(["0 مشروع", "مشروع واحد", "مشروعان", "3 مشاريع", "10 مشاريع", "11 مشروعًا", "99 مشروعًا", "100 مشروع", "101 مشروع", "102 مشروع", "103 مشاريع", "110 مشاريع", "111 مشروعًا"]);
    expect(ns.map(t.nPosts)).toEqual(["0 مقال", "مقال واحد", "مقالان", "3 مقالات", "10 مقالات", "11 مقالًا", "99 مقالًا", "100 مقال", "101 مقال", "102 مقال", "103 مقالات", "110 مقالات", "111 مقالًا"]);
  });

  it("puts the count of a whole list after its name", () => {
    expect(t.allWorks(1)).toBe("كل مشاريعي (1)");
    expect(t.allWritings(12)).toBe("كل مقالاتي (12)");
    expect(t.searchWorks(12)).toBe("ابحث في مشاريعي (12)");
    expect(t.searchWritings(12)).toBe("ابحث في مقالاتي (12)");
    expect(t.showAll(12)).toBe("اعرض الكل (12)");
  });
});

describe("the strings in Darija", () => {
  const t = ui("ary");

  it("says since and until a date", () => {
    expect(t.since("3 ماي 2024")).toBe("من 3 ماي 2024");
    expect(t.until("3 ماي 2024")).toBe("حتى 3 ماي 2024");
  });

  it("counts minutes in the singular, with two, and in the plural", () => {
    expect([1, 2, 3, 10, 11].map(t.readTime)).toEqual(["دقيقة وحدة", "جوج دقايق", "3 دقايق", "10 دقايق", "11 دقايق"]);
  });

  it("counts projects and posts in the singular, with two, in the plural up to ten, and in the singular past it", () => {
    expect([1, 2, 3, 10, 11].map(t.nProjects)).toEqual(["مشروع واحد", "جوج مشاريع", "3 مشاريع", "10 مشاريع", "11 مشروع"]);
    expect([1, 2, 3, 10, 11].map(t.nPosts)).toEqual(["مقال واحد", "جوج مقالات", "3 مقالات", "10 مقالات", "11 مقال"]);
  });

  it("puts the count of a whole list after its name", () => {
    expect(t.allWorks(1)).toBe("كلشي اللي خدمت (1)");
    expect(t.allWritings(12)).toBe("كلشي اللي كتبت (12)");
    expect(t.searchWorks(12)).toBe("قلّب ف اللي خدمت (12)");
    expect(t.searchWritings(12)).toBe("قلّب ف اللي كتبت (12)");
    expect(t.showAll(12)).toBe("بيّن كلشي (12)");
  });
});

describe("the strings in French", () => {
  const t = ui("fr");

  it("says since and until a date", () => {
    expect(t.since("3 mai 2024")).toBe("Depuis le 3 mai 2024");
    expect(t.until("3 mai 2024")).toBe("Jusqu’au 3 mai 2024");
  });

  it("counts in the singular for one, and the plural otherwise", () => {
    expect([1, 2].map(t.readTime)).toEqual(["1 minute", "2 minutes"]);
    expect([1, 2].map(t.allWorks)).toEqual(["1 projet", "Les 2 projets"]);
    expect([1, 2].map(t.allWritings)).toEqual(["1 publication", "Les 2 publications"]);
    expect([1, 2].map(t.searchWorks)).toEqual(["Chercher dans 1 projet", "Chercher parmi 2 projets"]);
    expect([1, 2].map(t.searchWritings)).toEqual(["Chercher dans 1 publication", "Chercher parmi 2 publications"]);
    expect([1, 2].map(t.nProjects)).toEqual(["1 projet", "2 projets"]);
    expect([1, 2].map(t.nPosts)).toEqual(["1 article", "2 articles"]);
    expect(t.showAll(12)).toBe("Tout afficher (12)");
  });
});

describe("the strings in Spanish", () => {
  const t = ui("es");

  it("says since and until a date", () => {
    expect(t.since("3 de mayo de 2024")).toBe("Desde el 3 de mayo de 2024");
    expect(t.until("3 de mayo de 2024")).toBe("Hasta el 3 de mayo de 2024");
  });

  it("counts in the singular for one, and the plural otherwise", () => {
    expect([1, 2].map(t.readTime)).toEqual(["1 minuto", "2 minutos"]);
    expect([1, 2].map(t.allWorks)).toEqual(["1 proyecto", "Los 2 proyectos"]);
    expect([1, 2].map(t.allWritings)).toEqual(["1 publicación", "Las 2 publicaciones"]);
    expect([1, 2].map(t.searchWorks)).toEqual(["Buscar en 1 proyecto", "Buscar en 2 proyectos"]);
    expect([1, 2].map(t.searchWritings)).toEqual(["Buscar en 1 publicación", "Buscar en 2 publicaciones"]);
    expect([1, 2].map(t.nProjects)).toEqual(["1 proyecto", "2 proyectos"]);
    expect([1, 2].map(t.nPosts)).toEqual(["1 artículo", "2 artículos"]);
    expect(t.showAll(12)).toBe("Mostrar todos (12)");
  });
});

describe("the strings in Italian", () => {
  const t = ui("it");

  it("says since and until a date", () => {
    expect(t.since("3 maggio 2024")).toBe("Dal 3 maggio 2024");
    expect(t.until("3 maggio 2024")).toBe("Fino al 3 maggio 2024");
  });

  it("counts in the singular for one, and the plural otherwise", () => {
    expect([1, 2].map(t.readTime)).toEqual(["1 minuto", "2 minuti"]);
    expect([1, 2].map(t.allWorks)).toEqual(["1 progetto", "Tutti i 2 progetti"]);
    expect([1, 2].map(t.allWritings)).toEqual(["1 pubblicazione", "Tutte le 2 pubblicazioni"]);
    expect([1, 2].map(t.searchWorks)).toEqual(["Cerca in 1 progetto", "Cerca tra 2 progetti"]);
    expect([1, 2].map(t.searchWritings)).toEqual(["Cerca in 1 pubblicazione", "Cerca tra 2 pubblicazioni"]);
    expect([1, 2].map(t.nProjects)).toEqual(["1 progetto", "2 progetti"]);
    expect([1, 2].map(t.nPosts)).toEqual(["1 articolo", "2 articoli"]);
    expect(t.showAll(12)).toBe("Mostra tutti (12)");
  });
});

describe("the strings in Japanese", () => {
  const t = ui("ja");

  it("says since and until a date, after it", () => {
    expect(t.since("2024年5月3日")).toBe("2024年5月3日から");
    expect(t.until("2024年5月3日")).toBe("2024年5月3日まで");
  });

  it("counts with the same words for one as for more", () => {
    expect([1, 2].map(t.readTime)).toEqual(["1分", "2分"]);
    expect([1, 2].map(t.nProjects)).toEqual(["1件のプロジェクト", "2件のプロジェクト"]);
    expect([1, 2].map(t.nPosts)).toEqual(["1件の記事", "2件の記事"]);
    expect(t.allWorks(12)).toBe("作品全12件");
    expect(t.allWritings(12)).toBe("文章全12件");
    expect(t.searchWorks(12)).toBe("作品全12件を検索");
    expect(t.searchWritings(12)).toBe("文章全12件を検索");
    expect(t.showAll(12)).toBe("すべて表示（12）");
  });
});
