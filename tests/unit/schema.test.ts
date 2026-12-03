import { beforeEach, describe, expect, it, vi } from "vitest";

import { canonicalLang } from "~/lib/canonical";
import { breadcrumbSchema, homeSchema, listSchema, pageSchema, person, postSchema, projectSchema } from "~/lib/schema";



// Which pages are English only is the content folder's to say (lib/canonical.ts): here, each test says.
vi.mock("~/lib/canonical", () => ({ canonicalLang: vi.fn((_path: string, lang: string) => lang) }));

/**
 * Says which pages show their main text in English only, in every language: the
 * others are their own language's.
 *
 * @param paths - The English-only pages' paths
 */
function englishOnly(...paths: string[]): void {
  vi.mocked(canonicalLang).mockImplementation((path, lang) => (paths.includes(path) ? "en" : lang));
}

const PERSON = { "@id": "https://ouss.es/#person" };

const ME = {
  "@type": "Person",
  "@id": "https://ouss.es/#person",
  "name": "Oussama Essamadi",
  "alternateName": ["أسامة الصمدي"],
  "jobTitle": "Software engineer",
  "url": "https://ouss.es/",
  "image": "https://ouss.es/og.jpg",
  "sameAs": [
    "https://github.com/eoussama",
    "https://www.linkedin.com/in/eoussama",
    "https://www.behance.net/eoussama",
    "https://dribbble.com/EOussama",
    "https://www.figma.com/@eoussama",
  ],
};

/**
 * A step of a trail, as search engines read it.
 *
 * @param position - Its place in the trail, from one
 * @param name - What it is called
 * @param item - Its address
 * @returns The step
 */
function step(position: number, name: string, item: string) {
  return { "@type": "ListItem", position, name, item };
}

beforeEach(() => {
  englishOnly();
});

describe("person", () => {
  it("names the person the same on every page: in Latin letters, with the Arabic name once beside it", () => {
    expect(person()).toStrictEqual(ME);
  });
});

describe("breadcrumbSchema", () => {
  it("trails from the home page to a page of no list", () => {
    expect(breadcrumbSchema("en", { path: "now/", name: "Now" })).toStrictEqual({
      "@type": "BreadcrumbList",
      "itemListElement": [step(1, "Home", "https://ouss.es/"), step(2, "Now", "https://ouss.es/p/now/")],
    });
  });

  it("goes through the list a page is in, in the page's language", () => {
    expect(breadcrumbSchema("fr", { path: "projects/dx/", name: "dx" }, "work")).toStrictEqual({
      "@type": "BreadcrumbList",
      "itemListElement": [
        step(1, "Accueil", "https://ouss.es/p/fr/"),
        step(2, "Projets", "https://ouss.es/p/fr/projects/"),
        step(3, "dx", "https://ouss.es/p/fr/projects/dx/"),
      ],
    });
    expect(breadcrumbSchema("ary", { path: "posts/jev/", name: "Jev" }, "writing")).toStrictEqual({
      "@type": "BreadcrumbList",
      "itemListElement": [
        step(1, "الصفحة الرئيسية", "https://ouss.es/p/ary/"),
        step(2, "شنو كتبت", "https://ouss.es/p/ary/posts/"),
        step(3, "Jev", "https://ouss.es/p/ary/posts/jev/"),
      ],
    });
  });

  it("names the English trail for a page whose text is English only", () => {
    englishOnly("posts/jev/");

    expect(breadcrumbSchema("ja", { path: "posts/jev/", name: "Jev" }, "writing")).toStrictEqual({
      "@type": "BreadcrumbList",
      "itemListElement": [
        step(1, "Home", "https://ouss.es/"),
        step(2, "Writings", "https://ouss.es/p/posts/"),
        step(3, "Jev", "https://ouss.es/p/posts/jev/"),
      ],
    });
    expect(canonicalLang).toHaveBeenCalledWith("posts/jev/", "ja");
  });
});

describe("listSchema", () => {
  it("lists each item at the address search engines list it at, in order", () => {
    englishOnly("posts/jev/");

    expect(listSchema("fr", {
      path: "posts/",
      name: "Publications",
      description: "Tout ce que j’ai écrit.",
      items: [{ name: "Jev", path: "posts/jev/" }, { name: "RAG", path: "posts/rag/" }],
    })).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          "name": "Publications",
          "description": "Tout ce que j’ai écrit.",
          "url": "https://ouss.es/p/fr/posts/",
          "inLanguage": "fr",
          "author": PERSON,
          "mainEntity": {
            "@type": "ItemList",
            "numberOfItems": 2,
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "Jev", "url": "https://ouss.es/p/posts/jev/" },
              { "@type": "ListItem", "position": 2, "name": "RAG", "url": "https://ouss.es/p/fr/posts/rag/" },
            ],
          },
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": [step(1, "Accueil", "https://ouss.es/p/fr/"), step(2, "Publications", "https://ouss.es/p/fr/posts/")],
        },
        ME,
      ],
    });
  });

  it("lists nothing, and says so, for a list with no items", () => {
    expect(listSchema("en", { path: "projects/", name: "Works", description: "Everything.", items: [] })).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          "name": "Works",
          "description": "Everything.",
          "url": "https://ouss.es/p/projects/",
          "inLanguage": "en",
          "author": PERSON,
          "mainEntity": { "@type": "ItemList", "numberOfItems": 0, "itemListElement": [] },
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": [step(1, "Home", "https://ouss.es/"), step(2, "Works", "https://ouss.es/p/projects/")],
        },
        ME,
      ],
    });
  });
});

describe("homeSchema", () => {
  it("describes the English site at the root, in English", () => {
    expect(homeSchema("en")).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebSite", "@id": "https://ouss.es/#site", "name": "Oussama Essamadi", "url": "https://ouss.es/", "inLanguage": "en", "author": PERSON },
        {
          "@type": "ProfilePage",
          "@id": "https://ouss.es/#page",
          "name": "Oussama Essamadi · Software engineer",
          "description": "I'm Oussama, a software engineer. I design and build web, desktop and mobile apps, system programs, AI tools, cloud services and open-source tools.",
          "url": "https://ouss.es/",
          "inLanguage": "en",
          "isPartOf": { "@id": "https://ouss.es/#site" },
          "mainEntity": PERSON,
        },
        ME,
      ],
    });
  });

  it("describes each other language's site at its own home page, in its own words", () => {
    expect(homeSchema("ar")).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebSite", "@id": "https://ouss.es/p/ar/#site", "name": "أسامة الصمدي", "url": "https://ouss.es/p/ar/", "inLanguage": "ar", "author": PERSON },
        {
          "@type": "ProfilePage",
          "@id": "https://ouss.es/p/ar/#page",
          "name": "أسامة الصمدي · مهندس برمجيات",
          "description": "أنا أسامة، مهندس برمجيات. أصمّم وأبني تطبيقات الويب وسطح المكتب والجوال، وبرامج النظام، وأدوات الذكاء الاصطناعي، والخدمات السحابية، وأدوات مفتوحة المصدر.",
          "url": "https://ouss.es/p/ar/",
          "inLanguage": "ar",
          "isPartOf": { "@id": "https://ouss.es/p/ar/#site" },
          "mainEntity": PERSON,
        },
        ME,
      ],
    });
  });
});

describe("postSchema", () => {
  const jev = { path: "posts/jev/", title: "Jev", summary: "A small language.", date: new Date("2026-03-03T09:30:00.000Z"), lang: "en" as const, tags: ["Rust", "Compilers"] };

  it("describes a post in its own language, at its page in the page's language", () => {
    expect(postSchema("fr", { ...jev, title: "Jev, en français", summary: "Un petit langage.", lang: "fr" })).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BlogPosting",
          "headline": "Jev, en français",
          "description": "Un petit langage.",
          "datePublished": "2026-03-03T09:30:00.000Z",
          "dateModified": "2026-03-03T09:30:00.000Z",
          "inLanguage": "fr",
          "keywords": ["Rust", "Compilers"],
          "url": "https://ouss.es/p/fr/posts/jev/",
          "mainEntityOfPage": "https://ouss.es/p/fr/posts/jev/",
          "image": "https://ouss.es/og.jpg",
          "author": PERSON,
          "publisher": PERSON,
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": [
            step(1, "Accueil", "https://ouss.es/p/fr/"),
            step(2, "Publications", "https://ouss.es/p/fr/posts/"),
            step(3, "Jev, en français", "https://ouss.es/p/fr/posts/jev/"),
          ],
        },
        ME,
      ],
    });
  });

  it("points an English post shown on another language's page to the English page", () => {
    englishOnly("posts/jev/");

    expect(postSchema("it", jev)).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BlogPosting",
          "headline": "Jev",
          "description": "A small language.",
          "datePublished": "2026-03-03T09:30:00.000Z",
          "dateModified": "2026-03-03T09:30:00.000Z",
          "inLanguage": "en",
          "keywords": ["Rust", "Compilers"],
          "url": "https://ouss.es/p/posts/jev/",
          "mainEntityOfPage": "https://ouss.es/p/posts/jev/",
          "image": "https://ouss.es/og.jpg",
          "author": PERSON,
          "publisher": PERSON,
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": [
            step(1, "Home", "https://ouss.es/"),
            step(2, "Writings", "https://ouss.es/p/posts/"),
            step(3, "Jev", "https://ouss.es/p/posts/jev/"),
          ],
        },
        ME,
      ],
    });
  });
});

describe("projectSchema", () => {
  it("describes a public project as source code, with its repository and languages, and a contribution as the person's part in it", () => {
    expect(projectSchema("es", {
      path: "projects/circus/",
      name: "circus",
      description: "Un juego de fiesta.",
      repo: "https://github.com/nakamaorg/circus",
      languages: ["TypeScript", "Rust"],
      tags: ["Gaming"],
      contribution: true,
    })).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "SoftwareSourceCode",
          "name": "circus",
          "description": "Un juego de fiesta.",
          "url": "https://ouss.es/p/es/projects/circus/",
          "mainEntityOfPage": "https://ouss.es/p/es/projects/circus/",
          "keywords": ["Gaming"],
          "codeRepository": "https://github.com/nakamaorg/circus",
          "programmingLanguage": ["TypeScript", "Rust"],
          "contributor": PERSON,
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": [
            step(1, "Inicio", "https://ouss.es/p/es/"),
            step(2, "Proyectos", "https://ouss.es/p/es/projects/"),
            step(3, "circus", "https://ouss.es/p/es/projects/circus/"),
          ],
        },
        ME,
      ],
    });
  });

  it("describes a private project as a work the person created, with no code to point to", () => {
    englishOnly("projects/vault/");

    expect(projectSchema("ja", {
      path: "projects/vault/",
      name: "vault",
      description: "A private store.",
      repo: null,
      languages: ["Go"],
      tags: ["Web"],
      contribution: false,
    })).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CreativeWork",
          "name": "vault",
          "description": "A private store.",
          "url": "https://ouss.es/p/projects/vault/",
          "mainEntityOfPage": "https://ouss.es/p/projects/vault/",
          "keywords": ["Web"],
          "creator": PERSON,
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": [
            step(1, "Home", "https://ouss.es/"),
            step(2, "Works", "https://ouss.es/p/projects/"),
            step(3, "vault", "https://ouss.es/p/projects/vault/"),
          ],
        },
        ME,
      ],
    });
  });
});

describe("pageSchema", () => {
  it("describes one of the site's own pages, with when it was brought up to date, named in its trail by its label", () => {
    expect(pageSchema("it", {
      path: "now/",
      title: "Cosa sto facendo",
      label: "Adesso",
      description: "Di cosa mi occupo ora.",
      updated: new Date("2026-11-01T00:00:00.000Z"),
    })).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "ProfilePage",
          "name": "Cosa sto facendo",
          "description": "Di cosa mi occupo ora.",
          "url": "https://ouss.es/p/it/now/",
          "inLanguage": "it",
          "dateModified": "2026-11-01T00:00:00.000Z",
          "mainEntity": PERSON,
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": [step(1, "Home", "https://ouss.es/p/it/"), step(2, "Adesso", "https://ouss.es/p/it/now/")],
        },
        ME,
      ],
    });
  });

  it("gives an English-only page in English, and no date where it gives none", () => {
    englishOnly("resume/");

    expect(pageSchema("ar", { path: "resume/", title: "Résumé", label: "CV", description: "Where I've worked." })).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "ProfilePage",
          "name": "Résumé",
          "description": "Where I've worked.",
          "url": "https://ouss.es/p/resume/",
          "inLanguage": "en",
          "mainEntity": PERSON,
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": [step(1, "Home", "https://ouss.es/"), step(2, "CV", "https://ouss.es/p/resume/")],
        },
        ME,
      ],
    });
  });
});
