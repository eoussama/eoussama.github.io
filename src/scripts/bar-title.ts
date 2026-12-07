/*
 * A post's title in the header, beside the way home (PostPage.astro's .bar-title), once
 * its heading has gone up under the header: where the reader is, as they read. It rises
 * into place as the heading leaves, and sinks back as the heading returns (global.css).
 */

const bar = document.querySelector<HTMLElement>(".bar");
const heading = document.querySelector<HTMLElement>(".post h1");

if (bar?.querySelector(".bar-title") && heading) {
  let watch: IntersectionObserver | undefined;

  // The heading watched against the header's lower edge, which moves as the header
  // wraps onto two lines on a narrow screen: told only as it crosses it.
  new ResizeObserver(() => {
    watch?.disconnect();
    // The latest of what it was told at once: a quick scroll can cross twice in a frame.
    watch = new IntersectionObserver((entries) => {
      const entry = entries.at(-1)!;

      bar.toggleAttribute("data-titled", !entry.isIntersecting && entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0));
    }, { rootMargin: `-${bar.offsetHeight}px 0px 0px 0px` });
    watch.observe(heading);
  }).observe(bar);
}
