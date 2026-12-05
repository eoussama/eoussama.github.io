import { tryCatchSync } from "@eoussama/core";

import { COUNTED, isCounting, track } from "./analytics";



/*
 * A post's thumbs, at its foot (PostPage.astro): whether it was useful, counted as
 * post_feedback with the post and "up" or "down". The row shows only while counting is
 * allowed (data-counting, analytics.ts), so a vote is never asked for that can't be
 * counted. One vote a post: it is kept in this browser, and the row shows it, thanked
 * for, on a later visit too, and in the post's other open tabs and languages at once;
 * the other thumb no longer counts.
 */

const row = document.querySelector<HTMLElement>("[data-feedback]");
const slug = row?.dataset.feedback ?? "";

if (row && slug) {
  const KEY = `${COUNTED}feedback:${slug}`;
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

  /** Takes the vote back off the row, once it is taken away (counting stopped). */
  const unvoted = () => {
    thumbs.forEach((button) => {
      button.setAttribute("aria-pressed", "false");
      button.removeAttribute("aria-disabled");
    });

    if (thanks) {
      thanks.textContent = "";
    }
  };

  /**
   * The vote this browser has kept for the post.
   *
   * @returns "up" or "down", or null before one
   */
  const kept = () => {
    const rating = tryCatchSync(() => localStorage.getItem(KEY))[1];

    return rating === "up" || rating === "down" ? rating : null;
  };

  /** Shows the vote kept, or none. */
  const sync = () => {
    const now = kept();

    if (now) {
      voted(now);
    }
    else {
      unvoted();
    }
  };

  sync();

  // Voted in another tab, or on the post in another language; or the vote taken away
  // there. Counting stopped or started again in this tab (analytics.ts), the vote it kept
  // only while counting gone with it.
  addEventListener("storage", (event) => {
    if (event.key === KEY) {
      sync();
    }
  });
  new MutationObserver(sync).observe(document.documentElement, { attributeFilter: ["data-counting"] });

  thumbs.forEach((button) => {
    button.addEventListener("click", () => {
      const rating = button.dataset.rating ?? "";

      if (button.getAttribute("aria-disabled") === "true" || !isCounting()) {
        return;
      }

      // Voted meanwhile in another tab this one hasn't heard from.
      const already = kept();

      if (already) {
        voted(already);

        return;
      }

      track("post_feedback", { content_type: "post", item_id: slug, rating });
      tryCatchSync(() => localStorage.setItem(KEY, rating));
      voted(rating);
    });
  });
}
