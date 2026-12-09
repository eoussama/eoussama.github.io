import { inlineScript } from "~/lib/inline-script";

import source from "~/scripts/list-turn.ts?raw";



/**
 * The list drawer opening out into its list's page and folding back (scripts/list-turn.ts),
 * as a script the page carries in its head: it has to be listening before the page is
 * first shown.
 */
export const LIST_TURN = inlineScript(source);
