/*
 * A comic in a post (.comic), opened over the page as large as it is drawn and as the
 * window allows, its credit under it (PostPage.astro's .zoom). It grows out of its place
 * in the post as the page fades back under it, and goes back into its place as it
 * closes: on a click anywhere but a link, on Escape, or with its close button. Without the script, or in a browser without dialogs, the comic's link
 * opens the comic on its own.
 */

const dialog = "showModal" in HTMLDialogElement.prototype ? document.querySelector<HTMLDialogElement>("dialog.zoom") : null;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const EASE = "cubic-bezier(.2,.75,.15,1)";
/** How long the comic takes to grow into place, and to go back into the post. */
const GROW = 420;
const SHRINK = 300;
/**
 * The room kept around the comic: at its sides and below its credit (less on a phone,
 * where the post's column runs nearly edge to edge already), and above it, for the
 * close button.
 */
const SIDE = 24;
const NARROW = 8;
const TOP = 72;
/** Between the comic and its credit. */
const SPACE = 16;

if (dialog) {
  const card = dialog.querySelector<HTMLElement>(".zoom-card")!;
  const cap = dialog.querySelector<HTMLElement>(".zoom-cap")!;
  const close = dialog.querySelector<HTMLElement>(".zoom-x")!;
  const img = document.createElement("img");

  img.className = "zoom-img";
  img.alt = "";
  card.append(img);

  /** The open comic's link in the post, and whether the keyboard opened it, for focus to go back to it. */
  let opener: HTMLAnchorElement | null = null;
  let keyboard = false;
  /** Its size at full: as drawn in its largest file, twice its size in the post where there is one. */
  let full = { width: 0, height: 0 };

  /** Sizes the comic to the window, never past its size at full, with room for its credit. */
  const fit = () => {
    const side = innerWidth < 640 ? NARROW : SIDE;
    const width = innerWidth - 2 * side;
    const height = innerHeight - TOP - side - SPACE - cap.offsetHeight;
    const scale = Math.max(0, Math.min(1, width / full.width, height / full.height));

    img.style.width = `${Math.round(full.width * scale)}px`;
    img.style.height = `${Math.round(full.height * scale)}px`;
  };

  /**
   * The transform that lays the comic, where it stands now, over a box.
   *
   * @param box - The box: the comic's place in the post
   * @returns The transform
   */
  const over = (box: DOMRect) => {
    const at = card.getBoundingClientRect();

    return `translate(${box.left - at.left}px, ${box.top - at.top}px) scale(${box.width / at.width})`;
  };

  /**
   * Opens a comic.
   *
   * @param link - Its link in the post
   */
  const open = (link: HTMLAnchorElement) => {
    const thumb = link.querySelector("img");

    if (!thumb) {
      return;
    }

    const twice = /-2x\.png$/.test(link.pathname) ? 2 : 1;

    full = { width: Number(thumb.getAttribute("width")) * twice, height: Number(thumb.getAttribute("height")) * twice };
    opener = link;
    keyboard = link.matches(":focus-visible");
    img.alt = thumb.alt;
    // The file the post shows, already in, until the largest is.
    img.src = thumb.currentSrc || thumb.src;

    if (img.src !== link.href) {
      const large = new Image();

      large.src = link.href;
      large.decode().then(() => {
        if (opener === link) {
          img.src = link.href;
        }
      }, () => {});
    }

    cap.replaceChildren(...[...link.closest("figure")?.querySelector("figcaption")?.childNodes ?? []].map(node => node.cloneNode(true)));
    dialog.setAttribute("aria-label", link.dataset.title ?? thumb.alt);
    dialog.classList.remove("is-closing");
    dialog.showModal();
    fit();

    if (!still.matches) {
      card.animate([{ transform: over(thumb.getBoundingClientRect()) }, { transform: "none" }], { duration: GROW, easing: EASE });

      for (const part of [cap, close]) {
        part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: GROW / 3, easing: "linear", fill: "backwards" });
      }
    }
  };

  /** Puts the comic back into its place in the post, or away where that is out of the window. */
  const shut = () => {
    if (!dialog.open || dialog.classList.contains("is-closing")) {
      return;
    }

    const box = opener?.querySelector("img")?.getBoundingClientRect();

    if (still.matches || !box) {
      dialog.close();

      return;
    }

    dialog.classList.add("is-closing");

    const seen = box.bottom > 0 && box.top < innerHeight;
    const going = [
      card.animate(seen ? [{ transform: "none" }, { transform: over(box) }] : [{ opacity: 1 }, { opacity: 0 }], { duration: SHRINK, easing: EASE, fill: "forwards" }),
      ...[cap, close].map(part => part.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHRINK / 2, easing: "linear", fill: "forwards" })),
    ];

    Promise.all(going.map(animation => animation.finished)).then(() => dialog.close(), () => {});
  };

  document.addEventListener("click", (event) => {
    const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a.comic-zoom");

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

  // However it closed, as it was before it opened.
  dialog.addEventListener("close", () => {
    dialog.classList.remove("is-closing");

    for (const animation of dialog.getAnimations({ subtree: true })) {
      animation.cancel();
    }

    if (keyboard) {
      opener?.focus({ preventScroll: true });
    }

    opener = null;
  });

  addEventListener("resize", () => {
    if (dialog.open) {
      fit();
    }
  });
}
