/*
 * The tooltips of the controls that are only an icon ([data-tip], Base.astro's .tip): the
 * control's name beside it, as the pointer rests on it or the keyboard comes to it, at
 * once from one to the next; gone as either leaves, on Escape, on a press or a scroll.
 * One popover, in the top layer, so over the command menu and the drawer too. Its words
 * are the control's own name (data-tip, or its aria-label as it is then: the filters'
 * count with it), which a screen reader already hears, so the tooltip itself is hidden
 * from one. A touch screen has none, as with the browser's own.
 *
 * Placed by CSS anchor positioning (global.css), under the control or over it where
 * there is no room; where a browser has none, or can't follow the control (Firefox, in
 * the menu over selected text, which a transform moves), by the script, the same way,
 * each frame while it shows, as the control may move (data-free). A browser without
 * popovers has no tooltips (iOS 16, say): the sheet keeps the tooltip shut there.
 */

const tip = "showPopover" in HTMLElement.prototype ? document.querySelector<HTMLElement>(".tip") : null;

/** How long the pointer rests on a control before its tooltip shows, and how soon after one went it shows at once. */
const REST = 350;
const NEXT = 300;
/** How far the tooltip keeps from its control, and from the window's edges. */
const GAP = 8;

const ANCHORED = CSS.supports("anchor-name: --tip");

/** The control whose tooltip shows, and whether the pointer showed it rather than the keyboard. */
let shown: HTMLElement | null = null;
let pointed = false;
/** When the last tooltip went: the pointer moving on from it to the next. */
let went = 0;
let timer = 0;
let frame = 0;

/**
 * The control with a tooltip a node is in.
 *
 * @param node - The node
 * @returns The control, or null
 */
function controlOf(node: EventTarget | null): HTMLElement | null {
  return node instanceof Element ? node.closest<HTMLElement>("[data-tip]") : null;
}

/** Puts the tooltip away. */
function hide() {
  clearTimeout(timer);
  cancelAnimationFrame(frame);

  if (shown) {
    went = performance.now();
  }

  shown?.style.removeProperty("anchor-name");
  shown = null;
  // Where the script set it, for the next tooltip to be placed afresh.
  tip?.removeAttribute("data-free");
  tip?.style.removeProperty("top");
  tip?.style.removeProperty("left");

  if (tip?.matches(":popover-open")) {
    tip.hidePopover();
  }
}

/**
 * Sets the tooltip under a control, centered on it and kept in the window; over it where
 * there is no room under it. Where anchor positioning doesn't place it (data-free).
 * Kept from the window's sides by the stylesheet's own measure of it (100%): with the
 * page held still under a dialog, Chromium keeps the scrollbar's strip and paints it
 * over the tooltip, though the page's width says the strip is free.
 *
 * @param popover - The tooltip
 * @param control - The control
 */
function place(popover: HTMLElement, control: HTMLElement) {
  const box = control.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = popover;
  let top = box.bottom + GAP;

  if (top + height > document.documentElement.clientHeight - GAP) {
    top = box.top - GAP - height;
  }

  popover.style.top = `${Math.round(top)}px`;
  popover.style.left = `clamp(${GAP}px, ${Math.round(box.left + box.width / 2 - width / 2)}px, 100% - ${width + GAP}px)`;
}

/**
 * Whether anchor positioning set the tooltip beside its control: not where the control
 * is moved by a transform it doesn't follow (Firefox).
 *
 * @param popover - The tooltip
 * @param control - The control
 * @returns Whether it did
 */
function beside(popover: HTMLElement, control: HTMLElement): boolean {
  const box = control.getBoundingClientRect();
  const at = popover.getBoundingClientRect();

  return (Math.abs(at.top - box.bottom - GAP) < 2 || Math.abs(at.bottom - box.top + GAP) < 2)
    && Math.abs(at.left + at.width / 2 - box.left - box.width / 2) < 2;
}

/** Keeps the tooltip the script places by its control, a frame at a time, as long as it shows. */
function follow() {
  if (tip && shown) {
    place(tip, shown);
    frame = requestAnimationFrame(follow);
  }
}

/**
 * Shows a control's tooltip.
 *
 * @param control - The control
 * @param byPointer - Whether the pointer shows it, rather than the keyboard
 */
function show(control: HTMLElement, byPointer = false) {
  const words = control.dataset.tip || control.getAttribute("aria-label");

  hide();

  if (!tip || !words || !control.isConnected) {
    return;
  }

  shown = control;
  pointed = byPointer;
  tip.textContent = words;

  if (ANCHORED) {
    control.style.setProperty("anchor-name", "--tip");
  }

  tip.showPopover();

  if (!ANCHORED || !beside(tip, control)) {
    tip.setAttribute("data-free", "");
    follow();
  }
}

if (tip) {
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") {
      return;
    }

    const control = controlOf(event.target);

    if (!control || control === shown) {
      return;
    }

    clearTimeout(timer);
    // From one tooltip to the next at once, as the browser's own do: the last one has
    // just gone as the pointer left its control.
    timer = window.setTimeout(show, shown || performance.now() - went < NEXT ? 0 : REST, control, true);
  });

  document.addEventListener("pointerout", (event) => {
    const control = controlOf(event.target);

    if (control && !control.contains(event.relatedTarget as Node | null)) {
      clearTimeout(timer);

      if (control === shown) {
        hide();
      }
    }
  });

  // The keyboard's way to a control, not a press's. In a moment: focus can arrive while
  // a popover is closing, given back to the control that opened it (a code block's
  // options, to their gear), and no other can open until it has.
  document.addEventListener("focusin", (event) => {
    const control = controlOf(event.target);

    if (control?.matches(":focus-visible")) {
      clearTimeout(timer);
      timer = window.setTimeout(show, 0, control);
    }
  });

  document.addEventListener("focusout", (event) => {
    if (controlOf(event.target) === shown) {
      hide();
    }
  });

  addEventListener("pointerdown", hide, true);
  // The page moves from under the pointer; the keyboard's control is brought into view
  // by a scroll, and its tooltip goes with it.
  addEventListener("scroll", () => {
    if (pointed) {
      hide();
    }
  }, { capture: true, passive: true });
  addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hide();
    }
  });
}
