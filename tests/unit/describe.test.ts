import { describe, expect, it } from "vitest";

import { describe as description } from "~/lib/describe";



/** Words before the ones a test is about, and a long word after them that runs past the length. */
const LEAD = "x".repeat(100);
const TAIL = "z".repeat(80);

/**
 * A sentence of a given length, its full stop included.
 *
 * @param n - Its length
 * @param letter - The letter it is written in
 * @returns The sentence
 */
function sentence(n: number, letter = "s"): string {
  return `${letter.repeat(n - 1)}.`;
}

/**
 * A Japanese sentence of a given length, its full stop included: twice as wide.
 *
 * @param n - Its length
 * @param kana - The kana it is written in
 * @returns The sentence
 */
function bun(n: number, kana: string): string {
  return `${kana.repeat(n - 1)}。`;
}

describe("describe", () => {
  it("keeps a description that fits as it is, its whitespace tidied", () => {
    expect(description("  Tools, libraries and apps.\n\n  Open   source\tor not.  ")).toBe("Tools, libraries and apps. Open source or not.");
  });

  it("keeps 160 characters whole, and cuts 161", () => {
    expect(description("a".repeat(160))).toBe("a".repeat(160));
    expect(description("a".repeat(161))).toBe(`${"a".repeat(159)}…`);
  });

  it("cuts a long description to the whole sentences that fit in 160 characters", () => {
    expect(description(`${sentence(100)} ${sentence(59)} ${sentence(30)}`)).toBe(`${sentence(100)} ${sentence(59)}`);
    expect(description(`${sentence(100)} ${sentence(60)} ${sentence(30)}`)).toBe(sentence(100));
  });

  it("ends a sentence at a full stop, an exclamation or question mark, or an ellipsis, with the quotes and brackets that close on it", () => {
    for (const end of [".", "!", "?", "…", ".\"", ".'", ".”", ".’", ".»", ".)", "?)”"]) {
      expect(description(`${"s".repeat(95)}${end} ${"t".repeat(80)}.`), end).toBe(`${"s".repeat(95)}${end}`);
    }
  });

  it("does not end a sentence at a comma", () => {
    expect(description(`${"s".repeat(95)}, ${"t".repeat(80)}.`)).toBe(`${"s".repeat(95)}…`);
  });

  it("keeps whole sentences that fill 90 characters, and cuts to whole words when they fill 89", () => {
    const words = "bb ".repeat(30).trim();

    expect(description(`${sentence(90)} ${words}`)).toBe(sentence(90));
    expect(description(`${sentence(89)} ${words}`)).toBe(`${sentence(89)} ${"bb ".repeat(23).trim()}…`);
  });

  it("cuts inside a word when the last space comes in the first half of the length", () => {
    expect(description(`${"a".repeat(81)} ${"b".repeat(100)}`)).toBe(`${"a".repeat(81)}…`);
    expect(description(`${"a".repeat(80)} ${"b".repeat(100)}`)).toBe(`${"a".repeat(80)} ${"b".repeat(78)}…`);
  });

  it("cuts at a clause that ends in the last 30% of the length", () => {
    for (const mark of [",", ";", ":", "،", "؛"]) {
      expect(description(`${"a".repeat(112)}${mark} ${"b".repeat(20)} ${"c".repeat(60)}`), mark).toBe(`${"a".repeat(112)}…`);
    }

    expect(description(`${"a".repeat(111)}, ${"b".repeat(20)} ${"c".repeat(60)}`)).toBe(`${"a".repeat(111)}, ${"b".repeat(20)}…`);
  });

  it("drops the words that need the next, one at a time", () => {
    expect(description(`${LEAD} cat sat on the ${TAIL}`)).toBe(`${LEAD} cat sat…`);
  });

  it("drops such words in every language of the site", () => {
    const cases = [
      ["cat sat to who", "cat sat"],
      ["chat et le", "chat"],
      ["chat une", "chat"],
      ["gato el", "gato"],
      ["gato para", "gato"],
      ["gatto il", "gatto"],
      ["gatto che", "gatto"],
      ["قطة في", "قطة"],
      ["قطة و", "قطة"],
    ];

    for (const [words, kept] of cases) {
      expect(description(`${LEAD} ${words} ${TAIL}`), words).toBe(`${LEAD} ${kept}…`);
    }
  });

  it("drops such a word however it is written, capitals included", () => {
    expect(description(`${LEAD} cat sat On The ${TAIL}`)).toBe(`${LEAD} cat sat…`);
  });

  it("drops such a word after a space, a comma, a colon, a dash, a bracket or a dot", () => {
    for (const mark of [" ", ",", ";", ":", "–", "—", "(", "·", "-", " — ("]) {
      expect(description(`${LEAD} cat${mark}the ${TAIL}`), mark).toBe(`${LEAD} cat…`);
    }
  });

  it("keeps a word that only starts or ends like such a word", () => {
    expect(description(`${LEAD} cat sat theory ${TAIL}`)).toBe(`${LEAD} cat sat theory…`);
    expect(description(`${LEAD} cat sat bathe ${TAIL}`)).toBe(`${LEAD} cat sat bathe…`);
  });

  it("stops dropping words before the description says too little", () => {
    expect(description(`${"a".repeat(50)}${" of".repeat(30)} ${"z".repeat(40)}`)).toBe(`${"a".repeat(50)}…`);
    expect(description(`${"a".repeat(49)}${" of".repeat(30)} ${"z".repeat(40)}`)).toBe(`${"a".repeat(49)} of…`);
  });

  it("drops the marks a cut leaves at its end", () => {
    for (const mark of [",", ";", ":", "،", "؛", "–", "—", "(", "·", "-", " — ("]) {
      expect(description(`${LEAD} cat${mark} ${TAIL}`), mark).toBe(`${LEAD} cat…`);
    }
  });

  it("joins Japanese sentences without spaces", () => {
    expect(description(`${bun(40, "あ")}${bun(30, "い")}${bun(20, "う")}`)).toBe(`${bun(40, "あ")}${bun(30, "い")}`);
  });

  it("ends a Japanese sentence at its full stop, exclamation or question mark", () => {
    for (const stop of ["。", "！", "？"]) {
      expect(description(`${"あ".repeat(40)}${stop}${"い".repeat(60)}。`), stop).toBe(`${"あ".repeat(40)}${stop}`);
    }
  });

  it("keeps whole Japanese sentences as wide as 50 characters, and cuts to a phrase when they are as wide as 48", () => {
    expect(description(`${bun(25, "あ")}${bun(60, "い")}`)).toBe(bun(25, "あ"));
    expect(description(`${bun(24, "あ")}${bun(60, "い")}`)).toBe(`${bun(24, "あ")}${"い".repeat(55)}…`);
  });

  it("keeps 80 Japanese characters whole, as wide as 160 Latin ones, and cuts 81 where the width runs out", () => {
    expect(description("あ".repeat(80))).toBe("あ".repeat(80));
    expect(description("あ".repeat(81))).toBe(`${"あ".repeat(79)}…`);
    expect(description(`a${"あ".repeat(100)}`)).toBe(`a${"あ".repeat(78)}…`);
  });

  it("cuts Japanese at its last comma when enough comes before it", () => {
    expect(description(`${"あ".repeat(25)}、${"い".repeat(80)}`)).toBe(`${"あ".repeat(25)}…`);
    expect(description(`${"あ".repeat(30)}、${"い".repeat(20)}、${"う".repeat(60)}`)).toBe(`${"あ".repeat(30)}、${"い".repeat(20)}…`);
  });

  it("cuts Japanese where the width runs out when its last comma comes too early, or past the cut", () => {
    expect(description(`${"あ".repeat(24)}、${"い".repeat(80)}`)).toBe(`${"あ".repeat(24)}、${"い".repeat(54)}…`);
    expect(description(`${"あ".repeat(100)}、${"い".repeat(10)}`)).toBe(`${"あ".repeat(79)}…`);
  });

  it("reads text in katakana or kanji as Japanese, as well as text in hiragana", () => {
    expect(description("ア".repeat(100))).toBe(`${"ア".repeat(79)}…`);
    expect(description("漢".repeat(100))).toBe(`${"漢".repeat(79)}…`);
  });

  it("keeps the space after an Arabic question mark between whole sentences", () => {
    expect(description(`${"ب".repeat(50)}؟ ${"ت".repeat(50)}؟ ${"ث".repeat(80)}.`)).toBe(`${"ب".repeat(50)}؟ ${"ت".repeat(50)}؟`);
  });

  it("counts each Chinese, Japanese and Korean character, and each full-width mark, as wide as two Latin ones", () => {
    for (const char of [..."漢あア한。、・ー「」！？（）：；，．"]) {
      expect(description(`${"a".repeat(48)}${char}`, ["More."]), char).toBe(`${"a".repeat(48)}${char}`);
    }
  });

  it("counts every other character as one", () => {
    for (const char of ["b", "é", "ب", "!", "?"]) {
      expect(description(`${"a".repeat(48)}${char}`, ["More."]), char).toBe(`${"a".repeat(48)}${char} More.`);
    }
  });

  it("cuts between characters as they are drawn, never inside an emoji", () => {
    const family = "👨‍👩‍👧";

    expect(description(`word ${"x".repeat(153)}😀${"y".repeat(20)}`)).toBe(`word ${"x".repeat(153)}😀…`);
    expect(description(`word ${"x".repeat(153)}${family}${"y".repeat(20)}`)).toBe(`word ${"x".repeat(153)}${family}…`);
    expect(description(`${"あ".repeat(78)}${family}${"い".repeat(10)}`)).toBe(`${"あ".repeat(78)}${family}…`);
  });

  it("finds a clause's end past an emoji where it is", () => {
    expect(description(`a ${"😀".repeat(20)}${"x".repeat(100)}, ${"z".repeat(60)}`)).toBe(`a ${"😀".repeat(20)}${"x".repeat(100)}…`);
  });

  it("counts an emoji made of several as one character", () => {
    expect(description(`${"a".repeat(48)}👨‍👩‍👧`, ["More."])).toBe(`${"a".repeat(48)}👨‍👩‍👧 More.`);
  });

  it("adds more sentences in turn until the description says enough, and no more", () => {
    expect(description("A short line.", ["A second sentence, long enough to say enough.", "Never added."])).toBe("A short line. A second sentence, long enough to say enough.");
    expect(description("A short line.", ["Still short.", "A third sentence, long enough."])).toBe("A short line. Still short. A third sentence, long enough.");
  });

  it("adds nothing to a description of 50 characters, and adds to one of 49", () => {
    expect(description(sentence(50), ["More."])).toBe(sentence(50));
    expect(description(sentence(49), ["More."])).toBe(`${sentence(49)} More.`);
  });

  it("skips an empty sentence", () => {
    expect(description("Short.", ["", "More."])).toBe("Short. More.");
  });

  it("adds a sentence after a Japanese stop without a space", () => {
    for (const stop of ["。", "！", "？"]) {
      expect(description(`短い説明${stop}`, ["次の文。"]), stop).toBe(`短い説明${stop}次の文。`);
    }
  });

  it("adds a sentence with a space after Japanese that does not end in a stop", () => {
    expect(description("短い。説明", ["次の文。"])).toBe("短い。説明 次の文。");
  });

  it("adds a sentence after a stop the description's trailing spaces hide", () => {
    expect(description("短い説明。  ", ["次の文。"])).toBe("短い説明。次の文。");
  });

  it("tidies the whitespace of what it adds", () => {
    expect(description("Short.", ["  More words.  "])).toBe("Short. More words.");
  });

  it("cuts the description and what it adds together when they run long", () => {
    expect(description("Short.", [`${"a".repeat(80)} ${"b".repeat(100)}`])).toBe(`Short. ${"a".repeat(80)}…`);
  });
});
