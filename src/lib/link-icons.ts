/*
 * The icons that end links, set once for the pages (LinkIcon.astro, Ext.astro) and the
 * posts' links (prose-links.ts), so a link in a post ends as one on a page does. Built
 * only with the site, never in a script the browser loads.
 */

import type { LucideIconData } from "@lucide/icons";
import type { IconOptions } from "./icons";

import ArrowLeftRight from "@lucide/icons/icons/arrow-left-right";
import ArrowUpRight from "@lucide/icons/icons/arrow-up-right";
import AtSign from "@lucide/icons/icons/at-sign";
import ChevronRight from "@lucide/icons/icons/chevron-right";
import Download from "@lucide/icons/icons/download";
import PanelRight from "@lucide/icons/icons/panel-right";
import Shuffle from "@lucide/icons/icons/shuffle";



/** An icon, with how it is set. */
export type SetIcon = IconOptions & { icon: LucideIconData };

/** What a link within the site opens. */
export type LinkKind = "list" | "page" | "shuffle" | "switch" | "mail" | "download";

/**
 * The icon at the end of a link within the site, shown on hover, by what it opens: a
 * drawer for a list, a chevron for a page, crossed arrows for a page picked at random,
 * two arrows for the drawer's switch to the other list, an at sign for an email, an arrow
 * down for a file. Their lines are as thick as the old drawings' were, at 11px.
 */
export const LINK_ICONS: Record<LinkKind, SetIcon> = {
  list: { icon: PanelRight, class: "lk-ic lk-list", size: 11, stroke: 1.3 },
  page: { icon: ChevronRight, class: "lk-ic lk-page", size: 11, stroke: 1.5 },
  shuffle: { icon: Shuffle, class: "lk-ic lk-shuffle", size: 11, stroke: 1.3 },
  switch: { icon: ArrowLeftRight, class: "lk-ic lk-switch", size: 11, stroke: 1.3 },
  mail: { icon: AtSign, class: "lk-ic lk-mail", size: 11, stroke: 1.25 },
  download: { icon: Download, class: "lk-ic lk-download", size: 11, stroke: 1.3 },
};

/** The arrow at the end of a link that leaves the site. */
export const OUT_ARROW: SetIcon = { icon: ArrowUpRight, class: "arrow", size: 11, stroke: 1.5 };
