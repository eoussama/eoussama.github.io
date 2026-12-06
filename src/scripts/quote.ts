import type { TextFragment } from "~/lib/quote-link";

import { tryCatch } from "@eoussama/core";

import { askedPassage, directivePassage, quoteLink } from "~/lib/quote-link";

import { track } from "./analytics";
import { once } from "./once";



/*
 * The menu over selected text (Quote.astro). A small menu shows under a selection in the
 * page's own text, as soon as a mouse starts one, once it settles otherwise: "Copy link"
 * puts a link to the passage on the clipboard, which opens the page on it, selected
 * (lib/quote-link.ts); on a post, "Cite" opens its citation's formats, each copied as it
 * is (lib/cite.ts).
 *
 * The selection itself, in the page's own text, is drawn as a marker leaves it (mark):
 * a stroke over each line, its edges not quite straight nor even, its ink grained, the
 * browser's own mark put away (data-marking). The menu hangs from it as a drop of it, in
 * its color, touching it, and comes out of it as it shows. On a spring, it slides along
 * under the pointer while the pointer is over the selection, under the lowest of its
 * lines there, going up where the last one stops short, then back; where it meets the
 * selection, liquid draws out into a neck as the two pull apart, and snaps once drawn
 * too far. On its way down to the menu, the pointer leaves it where it is.
 *
 * The passage is named by Google's text fragment generator, loaded the first time the
 * menu shows. A selection outside the page's text (the header, a menu, a field) has no
 * menu. The menu keeps the selection: pressing its buttons doesn't clear it, and what it
 * copies is the selection as it was when it showed.
 *
 * Opened from such a link, or from a browser's own where Chrome lets it be read, the page
 * finds the passage with the same library's matcher, selects it, as it was when it was
 * shared, and brings it into view, marked and with its menu, as if just selected.
 */

// Found by their classes and attributes: an id could be a heading's, made from its words.
const menu = document.querySelector<HTMLElement>(".qt");
const status = document.querySelector<HTMLElement>("[data-quote-status]");
const main = document.querySelector<HTMLElement>("main");
const linkButton = menu?.querySelector<HTMLButtonElement>("[data-quote-link]");
const citeButton = menu?.querySelector<HTMLButtonElement>("[data-quote-cite]");
const formats = menu?.querySelector<HTMLElement>(".qt-fmts");
const pill = menu?.querySelector<HTMLElement>(".qt-bar");
const neck = menu?.querySelector<SVGPathElement>(".qt-neck path");
const ink = document.querySelector<SVGPathElement>(".qt-mark path");
const grain = document.querySelector<SVGFilterElement>("#qt-ink");

/** How long a selection rests before the menu shows, and how long "copied" shows. */
const SETTLE = 250;
const DONE = 1600;

/** Where text is typed: a selection in it, or focus on it, is the field's own. */
const FIELDS = "input, textarea, select, [contenteditable]";

/**
 * Boxes that scroll on their own (a code block, a table, a formula): their text keeps the
 * browser's own mark, as a stroke drawn on the page wouldn't scroll with it, nor stop at
 * the box's edge (global.css).
 */
const SCROLLS = "pre, .table-box, .math-block";

/** How far the menu keeps from the window's edges, and from a selection it sits above. */
const EDGE = 8;

/** How far a marker's stroke reaches over a line's letters, and under them. */
const INK_OVER = 1;
const INK_UNDER = 2;

/**
 * The menu's spring: how hard it pulls, and how much it holds back, a little short of
 * enough for it to settle without going past.
 */
const STIFFNESS = 400;
const DAMPING = 24;

/** The spring of the neck's root on the selection: softer, so it trails the menu, and just enough held back not to go past. */
const ROOT_STIFFNESS = 200;
const ROOT_DAMPING = 28;

/**
 * Where the drop meets the selection: how far past the pill's sides the fillets reach
 * along the selection's edge, touching; drawn apart, how wide the neck is at its
 * narrowest, how much wider where it leaves the selection, and how long it may be drawn
 * out before it snaps.
 */
const FILLET = 8;
const WAIST = 12;
const FLARE = 20;
const SNAP = 28;
/** How far behind the menu the neck's root may trail, along the selection's edge. */
const LAG = 12;

const still = matchMedia("(prefers-reduced-motion: reduce)");

const loadGenerator = once(() => import("text-fragments-polyfill/dist/fragment-generation-utils.js").then((module) => {
  // A long page takes it longer than its own half second to make a passage unique.
  module.setTimeout(1500);

  return module;
}));

/** A line of selected text on the page: how far across it goes, and its letters' top and bottom. */
type Line = { left: number; right: number; top: number; bottom: number };

/** The selection the menu shows for, as it was then, and its lines. */
let range: Range | null = null;
let lines: Line[] = [];
let pressed = false;
/** Whether a mouse or a pen is down, making a selection the menu shows for as it grows. */
let dragging = false;
/** Where a mouse or a pen is, in the window: null for a touch, or out of the window. */
let pointer: { x: number; y: number } | null = null;
/** Where the menu is on the page, how fast it is going, and where it is headed. */
const spring = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
/** Whether where it is headed is to be worked out again, the pointer or the page having moved. */
let stale = false;
/** The line the menu hangs from: its stroke's bottom edge on the page, and how far along it nothing selected lies under it. */
const edge = { left: 0, right: 0, y: 0 };
/** Where the neck leaves the selection's edge, on the page, on a spring of its own. */
const root = { x: 0, vx: 0 };
/** The menu's pill: where its middle is across the menu, and its size. */
const bar = { middle: 0, width: 0, height: 0 };
/** The menu's size, and the window's, as last measured. */
const size = { width: 0, height: 0, windowWidth: 0, windowHeight: 0 };
/** Where along the selection the menu was last headed, or null since it showed: kept while the pointer is on its way to it. */
let held: number | null = null;
/** Whether the menu is above the selection, with no room under it: with no neck then. */
let above = false;
let frame = 0;
let last = 0;
/** Whether the menu was pressed since it showed: the selection a press on it clears (a touch screen's does), it keeps showing for. */
let engaged = false;
let timer = 0;
let doneTimer = 0;

/**
 * Whether a node is in the page's own text: in its main content, outside a field, a
 * button and a dialog. The menu is outside the main content.
 *
 * @param node - The node
 * @returns Whether a selection may start or end in it
 */
function inText(node: Node | null): boolean {
  const element = node instanceof Element ? node : node?.parentElement;

  return !!element && !!main?.contains(element) && !element.closest(`${FIELDS}, button, dialog`);
}

/** Hides the menu, its formats folded. */
function hide() {
  if (menu && !menu.hidden) {
    menu.hidden = true;
    showFormats(false);
  }

  range = null;
  held = null;
  engaged = false;
}

/**
 * Opens the citation's formats, or folds them away.
 *
 * @param open - Whether they show
 */
function showFormats(open: boolean) {
  citeButton?.setAttribute("aria-expanded", String(open));

  if (formats) {
    formats.hidden = !open;
  }
}

/**
 * The selection, where it is in the page's own text, in one piece: the marker and the
 * menu are for it alone. Text selected in a field is the field's own, wherever the
 * browser says the selection is (Chrome, at the field's parent). Firefox cuts a
 * selection into ranges around what can't be selected (a note that comes and goes with
 * the pointer): one piece still, where nothing seen lies between them; its several
 * ranges chosen at once (a table's cells, Ctrl and a drag) keep its own mark.
 *
 * @returns The selection's range, from its first range's start to its last's end, or
 * null where there is none in the page's text
 */
function ownRange(): Range | null {
  const selection = getSelection();

  if (!selection?.rangeCount || !selection.toString().trim() || document.activeElement?.matches(FIELDS)) {
    return null;
  }

  const whole = selection.getRangeAt(0).cloneRange();

  for (let index = 1; index < selection.rangeCount; index++) {
    const next = selection.getRangeAt(index);

    // In the order they were made, not the page's: only a range after the last joins it.
    if (whole.comparePoint(next.startContainer, next.startOffset) < 0) {
      return null;
    }

    const between = document.createRange();

    between.setStart(whole.endContainer, whole.endOffset);
    between.setEnd(next.startContainer, next.startOffset);

    if (seenIn(between)) {
      return null;
    }

    whole.setEnd(next.endContainer, next.endOffset);
  }

  return inText(whole.startContainer) && inText(whole.endContainer) ? whole : null;
}

/**
 * A length to a tenth of a pixel, as a path takes it.
 *
 * @param value - The length
 * @returns It, rounded
 */
function tenth(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Whether an element, or one it is in, keeps out of selections (a note that comes and
 * goes with the pointer), asked once per element of a measure: many share their
 * ancestors. Safari before its unprefixed property says so only prefixed.
 *
 * @param element - The element
 * @param known - What is known of elements already
 * @returns Whether it does
 */
function unselectable(element: Element | null, known: Map<Element, boolean>): boolean {
  if (!element || element === main) {
    return false;
  }

  let answer = known.get(element);

  if (answer === undefined) {
    const style = getComputedStyle(element);

    answer = (style.userSelect || style.getPropertyValue("-webkit-user-select")) === "none" || unselectable(element.parentElement, known);
    known.set(element, answer);
  }

  return answer;
}

/**
 * Whether an element's text shows as selected: not a screen reader's alone (clipped out
 * of sight, its box still as wide as its words), nor hidden, nor faded out (drawn again
 * once it has come in), nor kept out of selections.
 *
 * @param element - The element
 * @param known - What is known of elements already, as to selections
 * @returns Whether its text shows selected
 */
function seen(element: Element, known: Map<Element, boolean>): boolean {
  return !element.closest(".sr")
    && element.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false
    && !unselectable(element, known);
}

/**
 * Whether a range holds any text a reader sees: code, a table, a button's words
 * included, which the marker leaves to the browser, but not what can't be selected, nor
 * what is hidden or faded out.
 *
 * @param at - The range
 * @returns Whether it does
 */
function seenIn(at: Range): boolean {
  const walker = document.createTreeWalker(at.commonAncestorContainer, NodeFilter.SHOW_TEXT);
  const known = new Map<Element, boolean>();

  walker.currentNode = at.startContainer;

  for (let node = at.startContainer instanceof Text ? at.startContainer : walker.nextNode(); node; node = walker.nextNode()) {
    if (at.comparePoint(node, 0) > 0) {
      return false;
    }

    if (node instanceof Text && node.parentElement && node.data.trim() && at.intersectsNode(node) && seen(node.parentElement, known)) {
      return true;
    }
  }

  return false;
}

/**
 * The lines of a range's text on the page, each from where the range starts on it to
 * where it ends, as tall as its letters. Its text alone, the page's own: an element
 * wholly in the range would stand for all its lines at once, and a button's words, a
 * field's, a box's that scrolls on its own, or text not seen selected (seen) aren't
 * marked. Only the range's own text is walked, from where it starts to where it ends.
 *
 * @param at - The range
 * @returns Its lines, in order
 */
function linesOf(at: Range): Line[] {
  const lines: Line[] = [];
  const walker = document.createTreeWalker(at.commonAncestorContainer, NodeFilter.SHOW_TEXT);
  const part = document.createRange();
  // Asked once per element: most of a selection's text is in a few.
  const shows = new Map<Element, boolean>();
  const known = new Map<Element, boolean>();

  walker.currentNode = at.startContainer;

  for (let node = at.startContainer instanceof Text ? at.startContainer : walker.nextNode(); node; node = walker.nextNode()) {
    if (at.comparePoint(node, 0) > 0) {
      break;
    }

    const element = node.parentElement;

    if (!(node instanceof Text) || !element || !node.data.trim() || !at.intersectsNode(node) || !inText(node) || element.closest(SCROLLS)) {
      continue;
    }

    let shown = shows.get(element);

    if (shown === undefined) {
      shown = seen(element, known);
      shows.set(element, shown);
    }

    if (!shown) {
      continue;
    }

    part.selectNodeContents(node);

    if (node === at.startContainer) {
      part.setStart(node, at.startOffset);
    }

    if (node === at.endContainer) {
      part.setEnd(node, at.endOffset);
    }

    for (const rect of part.getClientRects()) {
      if (rect.width < 2 || rect.height < 4) {
        continue;
      }

      const box = { left: rect.left + scrollX, right: rect.right + scrollX, top: rect.top + scrollY, bottom: rect.bottom + scrollY };
      const middle = (box.top + box.bottom) / 2;
      // In order: the line it is on is almost always the last one. Pieces of a line apart
      // from each other (Arabic beside a Latin name, a grid's label and its text) stay
      // apart, rather than mark what lies between them.
      const line = lines.findLast(other => middle > other.top && middle < other.bottom && box.left <= other.right + 12 && box.right >= other.left - 12);

      if (line) {
        Object.assign(line, { left: Math.min(line.left, box.left), right: Math.max(line.right, box.right), top: Math.min(line.top, box.top), bottom: Math.max(line.bottom, box.bottom) });
      }
      else {
        lines.push(box);
      }
    }
  }

  return lines;
}

/**
 * A number from -1 to 1 that wanders smoothly along the page, the same at the same place
 * each time: a stroke keeps its shape as the selection grows.
 *
 * @param x - Where along the page
 * @param seed - Which wander
 * @returns It, there
 */
function wander(x: number, seed: number): number {
  const at = x / 37;
  const step = Math.floor(at);
  const ease = (at - step) ** 2 * (3 - 2 * (at - step));
  const pick = (n: number) => {
    const value = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;

    return (value - Math.floor(value)) * 2 - 1;
  };

  return pick(step) + (pick(step + 1) - pick(step)) * ease;
}

/**
 * A marker's stroke over a line, as a hand leaves it: its edges not quite straight, nor
 * as far apart all along, its ends cut on a slant by the marker's tip, the whole a
 * little off level. The ink's own grain is the sheet's (#qt-ink).
 *
 * @param line - The line
 * @returns The stroke's path, on the page
 */
function strokePath(line: Line): string {
  const seed = Math.round(line.top);
  const left = line.left - 2;
  const right = line.right + 2;
  const rise = wander(seed, 1) * 1.2 / Math.max(right - left, 1);
  const top = (x: number) => line.top - INK_OVER + wander(x, seed) * 1.2 + (x - left) * rise;
  const bottom = (x: number) => line.bottom + INK_UNDER + wander(x, seed + 5) * 1.5 + (x - left) * rise;
  const xs: number[] = [];

  for (let x = left + 3; x < right - 3; x += 8) {
    xs.push(x);
  }

  xs.push(right - 3);

  const over = xs.map(x => `L${tenth(x)} ${tenth(top(x))}`).join("");
  const under = xs.toReversed().map(x => `L${tenth(x)} ${tenth(bottom(x))}`).join("");
  const middle = (line.top + line.bottom) / 2;

  return `M${tenth(left + 1)} ${tenth(top(left) + 1)}${over}`
    + `Q${tenth(right + 1)} ${tenth(middle)} ${tenth(right - 1)} ${tenth(bottom(right))}${under}`
    + `Q${tenth(left - 2)} ${tenth(middle)} ${tenth(left + 1)} ${tenth(top(left) + 1)}Z`;
}

/**
 * Marks the selection as a marker would, where it is in the page's own text; the
 * browser's own mark, where it isn't. Its strokes are drawn again only where they
 * change, and their ink grained only as far as they go.
 *
 * @param own - The selection's range in the page's text, where it is already known
 */
function mark(own = ownRange()) {
  const marked = own ? linesOf(own) : [];
  const strokes = marked.map(strokePath).join("");

  document.documentElement.toggleAttribute("data-marking", !!own);

  if (!ink || ink.getAttribute("d") === strokes) {
    return;
  }

  ink.setAttribute("d", strokes);

  if (marked.length) {
    const left = Math.min(...marked.map(line => line.left)) - 8;
    const top = Math.min(...marked.map(line => line.top)) - 8;

    grain?.setAttribute("x", String(Math.floor(left)));
    grain?.setAttribute("y", String(Math.floor(top)));
    grain?.setAttribute("width", String(Math.ceil(Math.max(...marked.map(line => line.right)) + 8 - left)));
    grain?.setAttribute("height", String(Math.ceil(Math.max(...marked.map(line => line.bottom)) + 8 - top)));
  }
}

/**
 * Measures what the menu is placed by, as it shows and as the page or the menu changes,
 * not as the pointer moves: the selection's lines, the menu's size and the window's,
 * and whether the menu goes above the selection's last line, with no room under it.
 * Under, as a phone's own menu sits above a selection.
 */
function measure() {
  if (!menu || !range) {
    return;
  }

  lines = linesOf(range);

  // All of it in boxes that scroll on their own, say: under the range's box, then.
  if (!lines.length) {
    const box = range.getBoundingClientRect();

    lines = [{ left: box.left + scrollX, right: box.right + scrollX, top: box.top + scrollY, bottom: box.bottom + scrollY }];
  }

  const end = lines.at(-1);

  Object.assign(size, {
    width: menu.offsetWidth,
    height: menu.offsetHeight,
    windowWidth: document.documentElement.clientWidth,
    windowHeight: document.documentElement.clientHeight,
  });

  if (pill) {
    Object.assign(bar, { middle: pill.offsetLeft + pill.offsetWidth / 2, width: pill.offsetWidth, height: pill.offsetHeight });
  }

  above = !!end && end.bottom + INK_UNDER - scrollY + size.height > size.windowHeight - EDGE && end.top - scrollY - EDGE - size.height > EDGE;
  menu.toggleAttribute("data-above", above);
}

/**
 * Works out where the menu is headed: hanging under the selection's last line, in its
 * middle; while the pointer is over the selection, under the pointer, from the lowest of
 * its lines there, so it goes up where the last line stops short; where it was headed
 * while the pointer is on it, or on its way down to it. Kept in the window, clear of its
 * scrollbar.
 */
function target() {
  const end = lines.at(-1);

  if (!end) {
    return;
  }

  // The lowest of the lines across from a point: the selection's bottom there.
  const lowest = (x: number) => lines
    .filter(other => x >= other.left - 4 && x <= other.right + 4)
    .reduce<Line | null>((low, other) => (!low || other.bottom > low.bottom ? other : low), null);
  let middle = (end.left + end.right) / 2;

  if (pointer) {
    const x = pointer.x + scrollX;
    const y = pointer.y + scrollY;
    const onMenu = x >= spring.x - 4 && x <= spring.x + size.width + 4 && y >= spring.y - 4 && y <= spring.y + size.height + 4;
    const below = x >= spring.x - 24 && x <= spring.x + size.width + 24 && y >= edge.y - 8 && y <= spring.y + size.height;

    if (!onMenu && lines.some(other => x >= other.left - 4 && x <= other.right + 4 && y >= other.top - 6 && y <= other.bottom + 6)) {
      middle = x;
    }
    // On it, or on its way down to it: where it was headed, the formats opening under it
    // included.
    else if (held !== null && (onMenu || below)) {
      middle = held;
    }
  }

  const line = lowest(middle) ?? end;

  middle = Math.min(Math.max(middle, line.left), line.right);
  held = middle;

  // Along the line, how far its edge goes with nothing selected under it.
  let from = line.left;
  let to = line.right;

  for (const other of lines) {
    if (other.top >= line.bottom - 2) {
      if (other.right <= middle) {
        from = Math.max(from, other.right);
      }
      else if (other.left >= middle) {
        to = Math.min(to, other.left);
      }
    }
  }

  Object.assign(edge, { left: from, right: to, y: line.bottom + INK_UNDER });
  spring.tx = Math.min(Math.max(scrollX + EDGE, middle - bar.middle), scrollX + size.windowWidth - size.width - EDGE);
  spring.ty = above ? end.top - INK_OVER - EDGE - size.height : edge.y;
}

/**
 * Where along the selection's edge the neck leaves it: over the menu's pill, as far as
 * the edge goes.
 *
 * @returns Its distance from the page's left
 */
function rootAim(): number {
  const reach = Math.min(bar.width + 2 * FILLET, edge.right - edge.left) / 2;

  return Math.min(Math.max(spring.x + bar.middle, edge.left + reach), edge.right - reach);
}

/** Puts the menu, and its neck's root, where they are headed, at rest. */
function settle() {
  Object.assign(spring, { x: Math.round(spring.tx), y: Math.round(spring.ty), vx: 0, vy: 0 });
  Object.assign(root, { x: rootAim(), vx: 0 });
}

/**
 * Where the drop meets the selection, as liquid does: touching it, a fillet on either
 * side from the selection's edge down into the pill's; drawn apart, a neck pinched
 * between the two, thinner the further it is drawn, and gone once drawn too far, or
 * while the pill is still mostly in the selection, coming out of it.
 *
 * @param scaleX - How far the pill is drawn out across
 * @param scaleY - And down
 * @returns Its path, in the menu's own space, or "" where there is none
 */
function neckPath(scaleX: number, scaleY: number): string {
  const ax = root.x - spring.x;
  const ay = edge.y - spring.y;
  const bx = bar.middle;
  const width = bar.width * scaleX;
  const half = (bar.height * scaleY) / 2;
  const apart = Math.max(-ay, 0);
  const stretch = Math.hypot(bx - ax, apart) / SNAP;

  if (ay >= half || stretch >= 1) {
    return "";
  }

  const pinch = Math.min(apart / (SNAP / 2), 1);
  const mix = (from: number, to: number) => from + (to - from) * pinch;
  const waist = WAIST * (1 - stretch ** 2);
  // As wide across as it must be for its leaning to leave it as thick.
  const across = waist * Math.min(Math.hypot(bx - ax, half - ay) / (half - ay), 2);
  const top = Math.min(mix(width + 2 * FILLET, waist + FLARE), edge.right - edge.left);
  // Into the pill's sides at its middle, or within them where the edge is narrower.
  const side = Math.min(width / 2 - 1, top / 2);
  const bend = mix(ay + (half - ay) * 0.35, 0);
  const curve = (sign: number) => [
    mix(ax + sign * (top / 2 - FILLET * 0.55), ax + sign * across / 2),
    ay,
    mix(bx + sign * side, bx + sign * across / 2),
    bend,
  ].map(tenth);
  const [l1x, l1y, l2x, l2y] = curve(-1);
  const [r1x, r1y, r2x, r2y] = curve(1);

  // The ends reach into the selection's stroke and the pill, painted alike, so no seam
  // shows.
  return `M${tenth(ax - top / 2)} ${tenth(ay - 3)}V${tenth(ay)}C${l1x} ${l1y} ${l2x} ${l2y} ${tenth(bx - side)} ${tenth(half)}`
    + `H${tenth(bx + side)}C${r2x} ${r2y} ${r1x} ${r1y} ${tenth(ax + top / 2)} ${tenth(ay)}V${tenth(ay - 3)}Z`;
}

/** Sets the menu where the spring has it, its pill drawn out along the way it goes, as a drop is, and its neck. */
function draw() {
  if (!menu) {
    return;
  }

  const sx = Math.min(Math.abs(spring.vx) / 4000, 0.15);
  const sy = Math.min(Math.abs(spring.vy) / 4000, 0.15);
  const scaleX = (1 + sx) / (1 + sy);
  const scaleY = (1 + sy) / (1 + sx);

  menu.style.translate = `${spring.x}px ${spring.y}px`;
  pill?.style.setProperty("scale", sx || sy ? `${scaleX} ${scaleY}` : "");
  neck?.setAttribute("d", above ? "" : neckPath(scaleX, scaleY));
}

/**
 * Moves the menu a frame's worth along its spring, and on to the next frame until it
 * rests where it is headed.
 *
 * @param now - The frame's time
 */
function move(now: number) {
  frame = 0;

  if (!menu || menu.hidden) {
    return;
  }

  if (stale) {
    stale = false;
    target();
  }

  // A frame late (a busy page, a tab in the background) moves as far as one on time.
  const dt = Math.min(Math.max(now - last, 0), 1000 / 30) / 1000;

  last = now;
  spring.vx += (STIFFNESS * (spring.tx - spring.x) - DAMPING * spring.vx) * dt;
  spring.vy += (STIFFNESS * (spring.ty - spring.y) - DAMPING * spring.vy) * dt;
  spring.x += spring.vx * dt;
  spring.y += spring.vy * dt;

  const reach = rootAim();

  root.vx += (ROOT_STIFFNESS * (reach - root.x) - ROOT_DAMPING * root.vx) * dt;
  root.x = Math.min(Math.max(root.x + root.vx * dt, reach - LAG), reach + LAG);

  const rests = Math.abs(spring.tx - spring.x) < 0.5 && Math.abs(spring.ty - spring.y) < 0.5 && Math.abs(spring.vx) < 10 && Math.abs(spring.vy) < 10
    && Math.abs(reach - root.x) < 0.5 && Math.abs(root.vx) < 10;

  if (rests || still.matches) {
    settle();
  }
  else {
    frame = requestAnimationFrame(move);
  }

  draw();
}

/** Sets the menu moving toward where it is headed, from the next frame. */
function kick() {
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(move);
  }
}

/**
 * Sets the menu where it belongs, measured afresh: as it shows, there at once, or coming
 * out of the selection as a drop of it; there on its spring after.
 *
 * @param jump - Whether it shows
 */
function place(jump = false) {
  measure();
  target();

  if (jump || still.matches) {
    cancelAnimationFrame(frame);
    frame = 0;
    settle();

    if (jump && !still.matches && !above) {
      spring.y -= bar.height * 0.6;
      kick();
    }

    draw();
  }
  else {
    kick();
  }
}

/**
 * Shows the menu for the selection, or hides it where there is none in the page's text.
 *
 * @param own - The selection's range in the page's text, where it is already known
 */
function check(own = ownRange()) {
  if (!menu || !own) {
    if (!engaged) {
      hide();
    }

    return;
  }

  const fresh = menu.hidden === true;

  range = own;
  engaged = false;
  unsay();
  showFormats(false);
  menu.hidden = false;
  place(fresh);
  loadGenerator().catch(() => {});
}

/**
 * The id of the heading a range comes after (or is in), in the page's main content.
 *
 * @param at - The range
 * @returns The id, or "" before the first
 */
function sectionOf(at: Range): string {
  const start = document.createRange();
  let id = "";

  // By where each starts, the range's start included, wherever that is (in a heading,
  // or between two blocks).
  for (const heading of main?.querySelectorAll<HTMLElement>(":is(h1, h2, h3, h4, h5, h6)[id]") ?? []) {
    start.setStart(heading, 0);

    if (start.compareBoundaryPoints(Range.START_TO_START, at) > 0) {
      break;
    }

    id = heading.id;
  }

  return id;
}

/**
 * Text, as the clipboard takes it.
 *
 * @param text - The text, or what gives it
 * @param type - Its type
 * @returns It, once it is there
 */
async function blob(text: string | Promise<string>, type: string): Promise<Blob> {
  return new Blob([await text], { type });
}

/**
 * Puts text on the clipboard, with its HTML where it has some, so a document keeps its
 * italics. Called as the button is pressed, which is what lets a page write to the
 * clipboard: text still to come (a link, while its passage is named) is written once
 * it is there, the write itself already under way.
 *
 * @param text - The text, or what gives it
 * @param html - Its HTML, or ""
 * @returns Whether it was copied
 */
async function put(text: string | Promise<string>, html = ""): Promise<boolean> {
  // Run at once, up to its first wait: the write starts before it.
  const [error] = await tryCatch(async () => {
    if (typeof text === "string" && !html) {
      return navigator.clipboard.writeText(text);
    }

    if (typeof ClipboardItem === "undefined") {
      return navigator.clipboard.writeText(await text);
    }

    return navigator.clipboard.write([new ClipboardItem({
      "text/plain": blob(text, "text/plain"),
      ...(html && { "text/html": blob(html, "text/html") }),
    })]);
  });

  return !error;
}

/** Puts the buttons' icons back, and stops what was said from putting the menu away later. */
function unsay() {
  clearTimeout(doneTimer);
  linkButton?.removeAttribute("data-done");
  citeButton?.removeAttribute("data-done");

  if (status) {
    status.textContent = "";
  }
}

/**
 * Says what was copied, with a check on the button pressed and aloud, for a moment; or
 * that it couldn't be, with a cross.
 *
 * @param button - The button
 * @param copied - Whether it was copied
 * @param done - What to say when it was
 */
function said(button: HTMLButtonElement, copied: boolean, done: string) {
  unsay();
  button.dataset.done = copied ? "" : "failed";

  if (status) {
    status.textContent = copied ? done : menu?.dataset.failed ?? "";
  }

  doneTimer = window.setTimeout(() => {
    unsay();

    // Put away once copied, but not from under the keyboard that came to it (Tab from
    // the selection): Escape, or Tab on, puts it away then.
    if (copied && !menu?.contains(document.activeElement)) {
      hide();
    }
  }, DONE);
}

/**
 * Copies a link to the passage selected: to its section alone where the passage can't
 * be named.
 *
 * @returns Once it is copied, or couldn't be
 */
async function copyLink() {
  const at = range;

  if (!at || !linkButton) {
    return;
  }

  const page = location.origin + location.pathname;
  const section = sectionOf(at);
  const link = loadGenerator()
    .then((module): TextFragment | null => {
      // It widens the range it is given to whole words: a copy, so the selection stays.
      const made = module.generateFragmentFromRange(at.cloneRange());

      return made.status === module.GenerateFragmentStatus.SUCCESS && made.fragment ? made.fragment : null;
    })
    .catch(() => null)
    .then(fragment => quoteLink(page, section, fragment));
  const copied = await put(link);

  said(linkButton, copied, menu?.dataset.linkDone ?? "");

  if (copied) {
    track("share", { method: "quote_link", content_type: citeButton ? "post" : "page", item_id: location.pathname });
  }
}

/**
 * Copies a citation.
 *
 * @param format - Its format's button
 * @returns Once it is copied, or couldn't be
 */
async function copyCitation(format: HTMLButtonElement) {
  const copied = await put(format.dataset.text ?? "", format.dataset.html ?? "");

  // The formats fold away, and the menu with them back under the selection: focus on
  // one goes back to Cite.
  if (formats?.contains(document.activeElement)) {
    citeButton?.focus();
  }

  showFormats(false);
  place();

  if (citeButton) {
    said(citeButton, copied, menu?.dataset.citeDone ?? "");
  }

  if (copied) {
    track("cite", { format: format.dataset.cite ?? "", item_id: location.pathname });
  }
}

/**
 * Brings the passage a link opened the page on into view, clear of the bar at the top
 * (the page's scroll-padding), in the middle of the window where it fits, then selects
 * it: marked, with its menu, as any selection. Where it can't be found, the section the
 * link names stands in, the browser already there.
 *
 * @param asked - The passage
 * @param hush - Whether Chrome's own mark gives way to the selection: where its link names
 * this passage alone
 * @returns Once it is selected, or can't be
 */
async function arrive(asked: TextFragment, hush: boolean) {
  const [error, matcher] = await tryCatch(() => import("text-fragments-polyfill/text-fragment-utils"));

  if (error) {
    return;
  }

  const found = matcher.processTextFragmentDirective(asked)[0];
  const selection = getSelection();

  if (!found || !selection) {
    return;
  }

  // Chrome's own mark, for its own kind of link, gives way to the selection.
  document.documentElement.toggleAttribute("data-quoted", hush);

  // A press or a key meanwhile is the reader's: their own selection stands.
  let acted = false;
  const act = () => {
    acted = true;
  };

  addEventListener("pointerdown", act, { capture: true, once: true });
  addEventListener("keydown", act, { capture: true, once: true });

  // Measured once its words are set in the page's own fonts.
  await document.fonts.ready;

  const box = found.getBoundingClientRect();
  const clear = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;

  if (box.top < clear || box.bottom > innerHeight) {
    scrollBy({
      top: box.top - clear - Math.max(0, (innerHeight - clear - box.height) / 2),
      behavior: still.matches ? "instant" : "smooth",
    });

    // Selected once there, so its menu comes out of it where it is to be read, rather
    // than set above it while it is still low in the window. Safari says no scroll has
    // ended: a second is long enough for one.
    if (!still.matches) {
      await new Promise<void>((done) => {
        const late = setTimeout(done, 1000);

        addEventListener("scrollend", () => {
          clearTimeout(late);
          done();
        }, { once: true });
      });
    }
  }

  removeEventListener("pointerdown", act, { capture: true });
  removeEventListener("keydown", act, { capture: true });

  if (!acted) {
    selection.removeAllRanges();
    selection.addRange(found);
  }
}

if (menu && main) {
  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const address = navigation?.name ?? "";
  // Back, Forward or a reload return to where the reader was, as Chrome's own links do.
  const fresh = navigation?.type !== "back_forward" && navigation?.type !== "reload";
  const asked = fresh ? askedPassage(location.search) ?? directivePassage(address) : null;
  // Chrome's link may name more passages than the one selected: its mark stays for them.
  const hush = (address.split(":~:")[1]?.split("&").filter(part => part.startsWith("text=")).length ?? 0) <= 1;
  let marking = 0;
  /** Whether the menu is to be looked at again with the marker: a mouse's selection, as it grows. */
  let growing = false;
  // Once a frame, however often the selection or the page changes.
  const remark = () => {
    marking ||= requestAnimationFrame(() => {
      marking = 0;

      // Found once for the two.
      const own = ownRange();

      mark(own);

      if (growing) {
        growing = false;
        check(own);
      }
    });
  };
  // The page laid out again (the window resized, an image or a font come in): the marker
  // and the menu with it.
  const relayout = () => {
    remark();

    if (!menu.hidden) {
      place();
    }
  };

  new ResizeObserver(relayout).observe(main);
  // Text faded out isn't marked, nor hung from (seen): once it has come in, it is. Only
  // while there is a mark, and only for what fades, not every link's hover.
  main.addEventListener("animationend", () => {
    if (document.documentElement.hasAttribute("data-marking")) {
      relayout();
    }
  });
  main.addEventListener("transitionend", (event) => {
    if (document.documentElement.hasAttribute("data-marking") && (event.propertyName === "opacity" || event.propertyName === "visibility")) {
      relayout();
    }
  });
  // A font come in sets the lines anew, the page's size or not.
  document.fonts.addEventListener("loadingdone", relayout);

  if (asked) {
    arrive(asked, hush).catch(() => {});
  }

  document.addEventListener("selectionchange", () => {
    remark();
    clearTimeout(timer);

    if (dragging) {
      growing = true;
    }
    else if (!pressed) {
      timer = window.setTimeout(check, SETTLE);
    }
  });

  // A press elsewhere puts the menu away. While a mouse or a pen is down, the selection
  // it makes has the menu as it grows, the menu out of its way (data-drag); while a
  // finger is, whose selection the browser's own handles make, once it is let go.
  addEventListener("pointerdown", (event) => {
    if (menu.contains(event.target as Node)) {
      engaged = true;

      return;
    }

    pressed = true;
    dragging = event.pointerType !== "touch";
    menu.toggleAttribute("data-drag", dragging);
    hide();
  }, true);

  const released = () => {
    if (pressed) {
      pressed = false;
      dragging = false;
      menu.removeAttribute("data-drag");
      clearTimeout(timer);
      timer = window.setTimeout(check, 10);
    }
  };

  /** Works out again, at the next frame, where along the selection the menu is headed. */
  const follow = () => {
    if (!menu.hidden) {
      stale = true;
      kick();
    }
  };

  // The pointer the menu follows: a mouse's or a pen's, not a finger's, which lifts.
  addEventListener("pointermove", (event) => {
    pointer = event.pointerType === "touch" ? null : { x: event.clientX, y: event.clientY };
    follow();
  }, { passive: true });

  addEventListener("pointerout", (event) => {
    if (!event.relatedTarget) {
      pointer = null;
      follow();
    }
  });

  // The page moves under the pointer.
  addEventListener("scroll", () => {
    if (pointer) {
      follow();
    }
  }, { passive: true });

  addEventListener("pointerup", released, true);
  addEventListener("pointercancel", released, true);

  // Pressing a button keeps the selection, and focus where it was.
  menu.addEventListener("mousedown", event => event.preventDefault());

  document.addEventListener("focusin", (event) => {
    const target = event.target as Node;
    // Focus on the menu, or on the page's text and its links, keeps it.
    const stays = menu.contains(target) || (main.contains(target) && !(target instanceof Element && target.matches(FIELDS)));

    if (!stays) {
      hide();
    }
  });

  // The window, as well as the page: its height decides whether the menu fits under the
  // selection.
  addEventListener("resize", relayout);

  addEventListener("keydown", (event) => {
    if (menu.hidden) {
      return;
    }

    if (event.key === "Escape") {
      const inside = menu.contains(document.activeElement);

      hide();

      if (inside) {
        (document.activeElement as HTMLElement | null)?.blur();
      }
    }
    // From the selected text, Tab goes to the menu, which comes last on the page; not
    // from a link or a control that has focus, whose Tab is its own.
    else if (event.key === "Tab" && !event.shiftKey && (document.activeElement === document.body || document.activeElement === main)) {
      event.preventDefault();
      linkButton?.focus();
    }
  });

  linkButton?.addEventListener("click", () => {
    copyLink();
  });

  citeButton?.addEventListener("click", () => {
    // What was said of a link copied a moment ago would put the menu away under the formats.
    unsay();
    showFormats(citeButton.getAttribute("aria-expanded") !== "true");
    place();
  });

  formats?.querySelectorAll<HTMLButtonElement>("[data-cite]").forEach((format) => {
    format.addEventListener("click", () => {
      copyCitation(format);
    });
  });
}
