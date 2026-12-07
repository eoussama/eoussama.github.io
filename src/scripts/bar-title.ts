/*
 * A post's title in the header, beside the way home (PostPage.astro's .bar-title), once
 * its heading has gone up under the header: where the reader is, as they read. It rises
 * into place as the heading leaves, and sinks back as the heading returns (global.css).
 */

const bar = document.querySelector<HTMLElement>(".bar");
const heading = document.querySelector<HTMLElement>(".post h1");

if (bar?.querySelector(".bar-title") && heading) {
  let frame = 0;

  /** Shows the title once the heading's last line is under the header, and hides it as it comes back out. */
  const check = () => {
    frame = 0;
    bar.toggleAttribute("data-titled", heading.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom);
  };

  /** Checks again on the next frame, once however many times it is asked for before then. */
  const soon = () => {
    frame ||= requestAnimationFrame(check);
  };

  addEventListener("scroll", soon, { passive: true });
  addEventListener("resize", soon);
  check();
}
