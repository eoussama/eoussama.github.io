import { thrifty } from "./ahead";



/*
 * A comic in a post (.comic), opened over the page as large as it is drawn and as the
 * window allows, its credit under it (PostPage.astro's .zoom). It grows out of its place
 * in the post as the page fades back under it, and goes back into its place as it
 * closes: on a click anywhere but a link, on Escape, with its close button, or on a touch
 * screen, with a swipe. Meanwhile it is gone from the post, its credit too (data-zoomed),
 * as it is they that grew out of it, and they are back as it lands. Without
 * the script, the link opens the comic alone.
 *
 * It opens at once, on the file the post shows, and its largest file takes over once it
 * is in: fetched as the pointer or the keyboard comes to it, unless the visitor saves
 * data (ahead.ts). Its link gives that file's size (data-width, data-height). It is never
 * drawn smaller than in the post, scrolling where the window is too short for it, nor
 * larger than its largest file, one of the file's pixels to each of the page's: on a
 * sharp screen, larger than in the post means a little softer than in the post.
 */

const dialog = document.querySelector<HTMLDialogElement>("dialog.zoom");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const EASE = "cubic-bezier(.2,.75,.15,1)";
/** How long the comic takes to grow into place, and to go back into the post. */
const GROW = 420;
const SHRINK = 300;
/** How far a swipe goes, in pixels, before it sends the comic back. */
const SWIPE = 80;

if (dialog) {
  const card = dialog.querySelector<HTMLElement>(".zoom-card")!;
  const cap = dialog.querySelector<HTMLElement>(".zoom-cap")!;
  const img = document.createElement("img");

  img.className = "zoom-img";
  card.append(img);

  /** Each comic's largest file, fetched once it is wanted; asked for again after a failure. */
  const files = new Map<string, HTMLImageElement>();
  /** The open comic's link in the post. */
  let opener: HTMLAnchorElement | null = null;

  /**
   * A comic's largest file, fetched the first time it is asked for.
   *
   * @param link - Its link in the post
   * @returns The file, loading or loaded
   */
  const file = (link: HTMLAnchorElement) => {
    let large = files.get(link.href);

    if (!large) {
      large = new Image();
      large.addEventListener("error", () => files.delete(link.href));
      large.src = link.href;
      files.set(link.href, large);
    }

    return large;
  };

  /** Sizes the comic to the room the dialog leaves it under its credit, between its size in the post and its largest file's. */
  const fit = () => {
    const width = Number(opener!.dataset.width);
    const height = Number(opener!.dataset.height);
    const least = opener!.querySelector("img")!.offsetWidth / width;
    const style = getComputedStyle(dialog);
    const room = {
      width: dialog.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight),
      height: dialog.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom) - Number.parseFloat(style.rowGap) - cap.offsetHeight,
    };
    const scale = Math.min(1, Math.max(least, Math.min(room.width / width, room.height / height)));

    img.style.width = `${Math.round(width * scale)}px`;
    img.style.height = `${Math.round(height * scale)}px`;
  };

  /**
   * The transform that lays the comic, where its layout puts it, over a box. From its
   * layout rather than where it is drawn, which a running animation moves.
   *
   * @param box - The box: the comic's place in the post
   * @returns The transform
   */
  const over = (box: DOMRect) => {
    const frame = dialog.getBoundingClientRect();
    const left = frame.left + card.offsetLeft - dialog.scrollLeft;
    const top = frame.top + card.offsetTop - dialog.scrollTop;

    return `translate(${box.left - left}px, ${box.top - top}px) scale(${box.width / card.offsetWidth})`;
  };

  /**
   * Opens a comic.
   *
   * @param link - Its link in the post
   */
  const open = (link: HTMLAnchorElement) => {
    const thumb = link.querySelector("img")!;
    const large = file(link);

    opener = link;
    img.src = large.complete && large.naturalWidth ? large.src : thumb.currentSrc;
    img.alt = thumb.alt;
    large.decode().then(() => {
      if (opener === link) {
        img.src = large.src;
      }
    }, () => {});
    cap.innerHTML = link.closest("figure")?.querySelector("figcaption")?.innerHTML ?? "";
    link.closest("figure")?.setAttribute("data-zoomed", "open");
    dialog.setAttribute("aria-label", link.dataset.title ?? "");
    dialog.showModal();
    fit();

    if (!still.matches) {
      card.animate([{ transform: over(thumb.getBoundingClientRect()) }, { transform: "none" }], { duration: GROW, easing: EASE });
    }
  };

  /** Puts the comic back into its place in the post, from wherever it is drawn, or away where that is out of the window. */
  const shut = () => {
    if (!dialog.open || dialog.classList.contains("is-closing")) {
      return;
    }

    if (still.matches) {
      dialog.close();

      return;
    }

    const box = opener!.querySelector("img")!.getBoundingClientRect();
    const seen = box.bottom > 0 && box.top < innerHeight;
    const from = getComputedStyle(card).transform;

    for (const animation of card.getAnimations()) {
      animation.cancel();
    }

    dialog.classList.add("is-closing");
    opener!.closest("figure")?.setAttribute("data-zoomed", "closing");
    card.animate(seen ? [{ transform: from }, { transform: over(box) }] : [{ opacity: 1 }, { opacity: 0 }], { duration: SHRINK, easing: EASE, fill: "forwards" })
      .finished
      .then(() => dialog.close(), () => {});
  };

  /**
   * The comic's link an event came from, if any.
   *
   * @param event - The event
   * @returns The link, or null
   */
  const linkOf = (event: Event) => (event.target as Element).closest<HTMLAnchorElement>("a.comic-zoom");

  // Its largest file fetched as the reader heads for it.
  if (!thrifty) {
    for (const type of ["pointerover", "focusin"]) {
      document.addEventListener(type, (event) => {
        const link = linkOf(event);

        if (link) {
          file(link);
        }
      }, { passive: true });
    }
  }

  document.addEventListener("click", (event) => {
    const link = linkOf(event);

    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    event.preventDefault();
    open(link);
  });

  // Anywhere but a link in the credit, which opens where it leads.
  dialog.addEventListener("click", (event) => {
    if (!(event.target as Element).closest("a")) {
      shut();
    }
  });

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    shut();
  });

  // On a touch screen, a swipe sends it back too: the comic follows the finger, and goes
  // back into the post once let go far enough, or back to its place where it isn't. A
  // comic taller than the window scrolls as it would, and swipes away from its ends.
  let swipe: { x: number; y: number } | null = null;

  /**
   * How far a touch has gone since the swipe began.
   *
   * @param touch - The touch
   * @returns Across and down
   */
  const moved = (touch: Touch) => ({ x: touch.clientX - swipe!.x, y: touch.clientY - swipe!.y });

  /** The comic back to its place, where a swipe didn't go far enough. */
  const settle = () => {
    const from = card.style.transform;

    swipe = null;

    card.style.removeProperty("transform");

    if (from && !still.matches) {
      card.animate([{ transform: from }, { transform: "none" }], { duration: SHRINK, easing: EASE });
    }
  };

  dialog.addEventListener("touchstart", (event) => {
    const [touch] = event.touches;

    swipe = event.touches.length === 1 && touch && !dialog.classList.contains("is-closing") ? { x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });

  dialog.addEventListener("touchmove", (event) => {
    const [touch] = event.touches;

    if (!swipe || !touch || event.touches.length !== 1) {
      return;
    }

    const { x, y } = moved(touch);
    const scrolls = dialog.scrollHeight > dialog.clientHeight + 1;
    const atTop = dialog.scrollTop <= 0;
    const atEnd = dialog.scrollTop >= dialog.scrollHeight - dialog.clientHeight - 1;

    // A comic that scrolls, swiped up or down away from its ends: a scroll, not a swipe.
    if (!card.style.transform && scrolls && Math.abs(y) > Math.abs(x) && !(y > 0 ? atTop : atEnd)) {
      swipe = null;

      return;
    }

    if (Math.hypot(x, y) > 10) {
      card.style.transform = `translate(${x}px, ${y}px)`;
    }
  }, { passive: true });

  dialog.addEventListener("touchend", (event) => {
    const [touch] = event.changedTouches;

    if (!swipe || !touch) {
      return;
    }

    const { x, y } = moved(touch);

    if (Math.hypot(x, y) > SWIPE) {
      swipe = null;
      shut();
    }
    else {
      settle();
    }
  });

  dialog.addEventListener("touchcancel", settle);

  // However it closed, as it was before it opened. The browser hands focus back to the link.
  dialog.addEventListener("close", () => {
    dialog.classList.remove("is-closing");
    dialog.scrollTop = 0;
    card.style.removeProperty("transform");

    for (const animation of card.getAnimations()) {
      animation.cancel();
    }

    opener?.closest("figure")?.removeAttribute("data-zoomed");
    opener = null;
  });

  addEventListener("resize", () => {
    if (dialog.open && !dialog.classList.contains("is-closing")) {
      fit();
    }
  });
}
