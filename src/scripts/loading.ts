import LoaderCircle from "@lucide/icons/icons/loader-circle";



/*
 * A page on its way. On a slow connection the page a link opens can take a moment to
 * arrive, with nothing to say it is coming: so once a link to another page of the site
 * is followed, its icon (a chevron, or the crossed arrows of a page picked at random)
 * turns into a small spinning circle, the same size and color, until the page is left.
 * A page put back from the back/forward cache gets its icons back.
 *
 * Only a plain click that opens the page in place: not one handled on the page itself
 * (a list's drawer), one with a modifier key (a new tab or window), a file to download,
 * or a link to a place on the same page.
 *
 * The whole icon turns, not the circle inside it: Safari stops drawing a page the moment
 * a link is followed, and only an animation of an element's transform, which it hands to
 * the graphics card, goes on turning after that.
 */

/**
 * Lucide's loader-circle: a circle mostly drawn, which the icon turns. The icons show
 * more or less of Lucide's grid (lib/icons.ts), so it is scaled to take the same share of
 * each box, 0.62 of it across, its line kept as thick as the icon's.
 *
 * @param icon - The icon it takes the place of
 * @returns Its drawing
 */
function spinner(icon: SVGSVGElement): string {
  // The circle is 18 of the grid's units across.
  const scale = (0.62 * icon.viewBox.baseVal.width) / 18;
  const line = Number(icon.getAttribute("stroke-width")) / scale;

  return `<path d="${LoaderCircle.node[0]![1].d}" transform="translate(12 12) scale(${scale.toFixed(3)}) translate(-12 -12)" stroke-width="${line.toFixed(3)}"></path>`;
}

/** The icons turned, with what they drew before. */
const turned = new Map<SVGSVGElement, { link: HTMLAnchorElement; drawing: string }>();

/**
 * Whether a click on a link opens its page here, in place of this one.
 *
 * @param event - The click
 * @param link - The link clicked
 * @returns Whether this page is about to be left for the link's
 */
function leavesFor(event: MouseEvent, link: HTMLAnchorElement): boolean {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }

  if ((link.target && link.target !== "_self") || link.hasAttribute("download")) {
    return false;
  }

  const to = new URL(link.href, location.href);

  return to.origin === location.origin && (to.pathname !== location.pathname || to.search !== location.search);
}

// Listened to on the document, after the page's own handlers have had their say.
document.addEventListener("click", (event) => {
  const link = (event.target as Element | null)?.closest?.("a");
  // Any link's icon: those that stay on the page (a list's, an email's, a file's) are
  // left out by leavesFor() already.
  const icon = link?.querySelector<SVGSVGElement>(".lk-ic");

  if (!link || !icon || turned.has(icon) || !leavesFor(event, link)) {
    return;
  }

  turned.set(icon, { link, drawing: icon.innerHTML });
  icon.innerHTML = spinner(icon);
  icon.classList.add("lk-spin");
  link.dataset.loading = "";
});

addEventListener("pageshow", (event) => {
  if (!event.persisted) {
    return;
  }

  turned.forEach(({ link, drawing }, icon) => {
    icon.innerHTML = drawing;
    icon.classList.remove("lk-spin");
    delete link.dataset.loading;
  });
  turned.clear();
});

export {};
