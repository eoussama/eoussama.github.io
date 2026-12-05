import { tryCatchSync } from "@eoussama/core";

import { isCounting, track } from "./analytics";



/*
 * A post's thumbs, at its foot (PostPage.astro): whether it was useful, counted as
 * post_feedback with the post and "up" or "down". The row shows only while counting is
 * allowed (data-counting, analytics.ts), so a vote is never asked for that can't be
 * counted. One vote a post: it is kept in this browser, and the row shows it, thanked
 * for, on a later visit too; the other thumb no longer counts.
 */

const row = document.querySelector<HTMLElement>("[data-feedback]");
const slug = row?.dataset.feedback ?? "";

if (row && slug) {
  const KEY = `feedback:${slug}`;
  const thumbs = row.querySelectorAll<HTMLButtonElement>("[data-rating]");
  const thanks = row.querySelector<HTMLElement>("[data-feedback-thanks]");

  /**
   * Shows the vote: its thumb pressed, both thumbs done with, and the thanks.
   *
   * @param rating - "up" or "down"
   */
  const voted = (rating: string) => {
    thumbs.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.rating === rating));
      button.setAttribute("aria-disabled", "true");
    });

    if (thanks) {
      thanks.textContent = thanks.dataset.feedbackThanks ?? "";
    }
  };

  const kept = tryCatchSync(() => localStorage.getItem(KEY))[1];

  if (kept === "up" || kept === "down") {
    voted(kept);
  }

  thumbs.forEach((button) => {
    button.addEventListener("click", () => {
      const rating = button.dataset.rating ?? "";

      if (button.getAttribute("aria-disabled") === "true" || !isCounting()) {
        return;
      }

      track("post_feedback", { content_type: "post", item_id: slug, rating });
      tryCatchSync(() => localStorage.setItem(KEY, rating));
      voted(rating);
    });
  });
}
