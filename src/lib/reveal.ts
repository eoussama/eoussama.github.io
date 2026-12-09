import { inlineScript } from "~/lib/inline-script";

import source from "~/scripts/reveal.ts?raw";



/** The first-load entrance (scripts/reveal.ts), as a script the page carries in its head. */
export const REVEAL = inlineScript(source);
