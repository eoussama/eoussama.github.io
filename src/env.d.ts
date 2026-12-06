interface ImportMetaEnv {
  /** Google Analytics 4 measurement ID (G-…); leave unset to turn analytics off. */
  readonly PUBLIC_GA_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Google's text fragment generator (scripts/quote.ts), which ships without types: what is used of it.
declare module "text-fragments-polyfill/dist/fragment-generation-utils.js" {
  /** What becomes of a passage asked for: named, or not (its other statuses say why). */
  export const GenerateFragmentStatus: { SUCCESS: 0 };

  /**
   * Names a passage, unique on the page, widening the range given to whole words.
   *
   * @param range - The passage
   * @returns What became of it, and the passage named where it could be
   */
  export function generateFragmentFromRange(range: Range): { status: number; fragment?: import("./lib/quote-link").TextFragment };

  /**
   * Sets how long naming a passage may take.
   *
   * @param ms - The time, in milliseconds, or null for no limit
   */
  export function setTimeout(ms: number | null): void;
}

// Its matcher (scripts/quote.ts), which ships without types: what is used of it.
declare module "text-fragments-polyfill/text-fragment-utils" {
  /**
   * Finds a passage on the page, as a browser finds a text fragment.
   *
   * @param fragment - The passage
   * @returns Where it is: the first two places, where there are more than one; none where it isn't
   */
  export function processTextFragmentDirective(fragment: import("./lib/quote-link").TextFragment): Range[];
}

/** One of Lucide's icons, as data (lib/icons.ts): the package types only its index. */
declare module "@lucide/icons/icons/*" {
  const icon: import("@lucide/icons").LucideIconData;

  export default icon;
}
