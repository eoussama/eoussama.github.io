interface ImportMetaEnv {
  /** Google Analytics 4 measurement ID (G-…); leave unset to turn analytics off. */
  readonly PUBLIC_GA_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** One of Lucide's icons, as data (lib/icons.ts): the package types only its index. */
declare module "@lucide/icons/icons/*" {
  const icon: import("@lucide/icons").LucideIconData;

  export default icon;
}
