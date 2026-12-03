import latte from "@shikijs/themes/catppuccin-latte";
import mocha from "@shikijs/themes/catppuccin-mocha";
import { describe, expect, it, vi } from "vitest";

import { CODE_THEMES } from "~/lib/code-themes";



/** The site's code backgrounds, light and dark. */
const LIGHT_BG = "#f1edf4";
const DARK_BG = "#1d1f2b";

/**
 * A color's relative luminance, as WCAG 2 defines it.
 *
 * @param hex - The color, as #rrggbb
 * @returns Its luminance, from 0 to 1
 */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)].map((pair) => {
    const v = Number.parseInt(pair, 16) / 255;

    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * The contrast ratio of two colors, as WCAG 2 defines it.
 *
 * @param a - One color
 * @param b - The other
 * @returns Their ratio, from 1 to 21
 */
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);

  return (light! + 0.05) / (dark! + 0.05);
}

/**
 * Each token's color in a theme.
 *
 * @param theme - The theme
 * @param theme.tokenColors - Its tokens
 * @returns The colors, undefined where a token has none
 */
function colors(theme: { tokenColors?: { settings: { foreground?: string } }[] }): (string | undefined)[] {
  return (theme.tokenColors ?? []).map(token => token.settings.foreground);
}

/**
 * The themes, made from a light and a dark theme of the test's own.
 *
 * @param light - The light theme
 * @param dark - The dark theme
 * @returns The themes, made readable
 */
async function made(light: object, dark: object) {
  vi.resetModules();
  vi.doMock("@shikijs/themes/catppuccin-latte", () => ({ default: light }));
  vi.doMock("@shikijs/themes/catppuccin-mocha", () => ({ default: dark }));

  const { CODE_THEMES: themes } = await import("~/lib/code-themes");

  vi.doUnmock("@shikijs/themes/catppuccin-latte");
  vi.doUnmock("@shikijs/themes/catppuccin-mocha");

  return themes;
}

describe("the code themes", () => {
  it("names each theme after the Catppuccin flavor it is made from", () => {
    expect(CODE_THEMES.light.name).toBe("catppuccin-latte-readable");
    expect(CODE_THEMES.dark.name).toBe("catppuccin-mocha-readable");
  });

  it("keeps everything of a theme but its name and token colors", () => {
    expect({ ...CODE_THEMES.light, name: latte.name, tokenColors: latte.tokenColors }).toEqual(latte);
    expect({ ...CODE_THEMES.dark, name: mocha.name, tokenColors: mocha.tokenColors }).toEqual(mocha);
  });

  it("keeps every token, and everything of it but its color", () => {
    for (const [made, theme] of [[CODE_THEMES.light, latte], [CODE_THEMES.dark, mocha]] as const) {
      expect(made.tokenColors).toHaveLength(theme.tokenColors!.length);

      made.tokenColors!.forEach((token, i) => {
        const own = theme.tokenColors![i]!;

        expect({ ...token, settings: { ...token.settings, foreground: own.settings.foreground } }).toEqual(own);
      });
    }
  });

  it("makes every Latte color read on the light background, at 4.6 to 1 at least", () => {
    for (const color of colors(CODE_THEMES.light)) {
      if (color) {
        expect(contrast(color, LIGHT_BG), color).toBeGreaterThanOrEqual(4.6);
      }
    }
  });

  it("darkens only the Latte colors that don't read, and leaves the others as they are", () => {
    const before = colors(latte);
    const after = colors(CODE_THEMES.light);
    let darkened = 0;

    before.forEach((color, i) => {
      if (color && contrast(color, LIGHT_BG) < 4.6) {
        darkened++;
        expect(luminance(after[i]!), color).toBeLessThan(luminance(color));
      }
      else {
        expect(after[i]).toBe(color);
      }
    });

    expect(darkened).toBeGreaterThan(0);
  });

  it("leaves every Mocha color as it is, as each already reads on the dark background", () => {
    expect(colors(CODE_THEMES.dark)).toEqual(colors(mocha));

    for (const color of colors(mocha)) {
      if (color) {
        expect(contrast(color, DARK_BG), color).toBeGreaterThanOrEqual(4.6);
      }
    }
  });

  it("leaves a token without a color without one", () => {
    const bare = latte.tokenColors!.flatMap((token, i) => (token.settings.foreground ? [] : [i]));

    expect(bare.length).toBeGreaterThan(0);

    for (const i of bare) {
      expect(CODE_THEMES.light.tokenColors![i]!.settings.foreground).toBeUndefined();
    }
  });
});

describe("the code themes, made from colors of the test's own", () => {
  const light = {
    name: "test-light",
    type: "light",
    colors: { "editor.background": "#eff1f5" },
    tokenColors: [
      { scope: "string", settings: { foreground: "#40a02b" } },
      { scope: "variable", settings: { foreground: "#4c4f69" } },
      { scope: "support", settings: { foreground: "#04a5e5" } },
      { scope: "keyword", settings: { foreground: "#ffffff" } },
      { scope: "constant", settings: { foreground: "#FE640B" } },
      { scope: "comment", settings: { foreground: "#df8e1d80", fontStyle: "italic" } },
      { scope: "punctuation", settings: { foreground: "#4c4f69cc" } },
      { scope: "invalid", settings: { foreground: "#fff" } },
      { scope: "markup.bold", settings: { foreground: "red" } },
      { scope: "markup.italic", settings: { fontStyle: "italic" } },
    ],
  };
  const dark = {
    name: "test-dark",
    type: "dark",
    colors: { "editor.background": "#1e1e2e" },
    tokenColors: [
      { scope: "variable", settings: { foreground: "#cdd6f4" } },
      { scope: "comment", settings: { foreground: "#6c7086" } },
      { scope: "string", settings: { foreground: "#000a00" } },
      { scope: "keyword", settings: { foreground: "#1d1f2b" } },
      { scope: "punctuation", settings: { foreground: "#45475a80" } },
    ],
  };

  it("darkens a color on the light background, a step at a time, only until it reads", async () => {
    const themes = await made(light, dark);

    expect(colors(themes.light)).toEqual([
      "#2f7620",
      "#4c4f69",
      "#04729e",
      "#6b6b6b",
      "#b04508",
      "#915c1480",
      "#4c4f69cc",
      "#fff",
      "red",
      undefined,
    ]);
  });

  it("lightens a color on the dark background, a step at a time, only until it reads", async () => {
    const themes = await made(light, dark);

    expect(colors(themes.dark)).toEqual(["#cdd6f4", "#85899a", "#868a86", "#8d8e94", "#87889480"]);
  });

  it("keeps the rest of each token as it was", async () => {
    const themes = await made(light, dark);

    expect(themes.light.tokenColors![5]).toEqual({ scope: "comment", settings: { foreground: "#915c1480", fontStyle: "italic" } });
    expect(themes.light.tokenColors![9]).toEqual({ scope: "markup.italic", settings: { fontStyle: "italic", foreground: undefined } });
    expect(themes.dark).toEqual({ ...dark, name: "test-dark-readable", tokenColors: themes.dark.tokenColors });
  });

  it("names a theme after the one it is made from", async () => {
    const themes = await made(light, dark);

    expect(themes.light.name).toBe("test-light-readable");
    expect(themes.dark.name).toBe("test-dark-readable");
  });

  it("makes a theme without token colors without them", async () => {
    const themes = await made({ name: "bare", type: "light", colors: {} }, dark);

    expect(themes.light).toEqual({ name: "bare-readable", type: "light", colors: {}, tokenColors: undefined });
  });
});
