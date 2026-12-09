import { tryCatchSync } from "@eoussama/core";



/*
 * The few things on every page that need a script: the theme switch, the header
 * menus, the greeting and the signature. Everything else is plain HTML and CSS.
 */

type Theme = "light" | "dark" | "auto";
type Hello = { text: string; lang: string; dir: string };

const root = document.documentElement;
const bar = document.querySelector<HTMLElement>(".bar");
let open: HTMLButtonElement | null = null;
const prefersDark = matchMedia("(prefers-color-scheme: dark)");
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Saves a value. Storage can throw (private windows, blocked cookies), and a failed
 * write only means the choice is not remembered.
 *
 * @param where - Local storage lasts, session storage ends with the visit
 * @param key - The name to save it under
 * @param value - The value to save
 */
function remember(where: "local" | "session", key: string, value: string) {
  tryCatchSync(() => (where === "local" ? localStorage : sessionStorage).setItem(key, value));
}

/* ---------- Theme ---------- */

/**
 * The colours a theme shows right now.
 *
 * @param theme - The theme picked
 * @returns "dark" or "light", following the system for "auto"
 */
function modeOf(theme: Theme) {
  if (theme !== "auto") {
    return theme;
  }

  return prefersDark.matches ? "dark" : "light";
}

/**
 * Puts a theme on the page and marks its button as pressed.
 *
 * @param theme - The theme to show
 */
function applyTheme(theme: Theme) {
  root.dataset.theme = theme;
  root.dataset.mode = modeOf(theme);

  document.querySelectorAll<HTMLButtonElement>("[data-theme-pick]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.themePick === theme));
  });

  const meta = document.querySelector<HTMLMetaElement>("meta[name=theme-color]");

  if (meta) {
    meta.content = getComputedStyle(root).getPropertyValue("--bg").trim();
  }
}

/**
 * Slides the soft pill from the old theme's button to the new one.
 *
 * @param from - Where the pill was, or null when it was not shown
 * @param button - The newly pressed button
 */
function movePill(from: DOMRect | null, button: HTMLElement) {
  const pill = button.querySelector<HTMLElement>(".th-pill");
  const to = pill?.getBoundingClientRect();

  if (!from?.width || !pill || !to?.width || reducedMotion()) {
    return;
  }

  pill.animate(
    [
      { transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` },
      { transformOrigin: "0 0", transform: "none" },
    ],
    { duration: 340, easing: "cubic-bezier(.55,0,.15,1)" },
  );
}

/** Where the pointer was last seen. */
const pointer = { x: -1, y: -1 };

document.addEventListener("pointermove", (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
}, { capture: true, passive: true });

/**
 * Switches the theme. When the colours change, the new theme spreads in a circle
 * from the button pressed until it covers the page, with a faint ring on its edge.
 *
 * @param theme - The theme picked
 * @param button - The button pressed, where the circle starts
 */
function pickTheme(theme: Theme, button: HTMLElement) {
  const current = (root.dataset.theme as Theme) || "auto";

  if (current === theme) {
    return;
  }

  remember("local", "theme", theme);

  const before = document.querySelector(`[data-theme-pick="${current}"] .th-pill`)?.getBoundingClientRect() ?? null;
  const change = () => {
    applyTheme(theme);
    movePill(before, button);
  };

  if (modeOf(current) === modeOf(theme) || reducedMotion() || !document.startViewTransition) {
    change();

    return;
  }

  const box = button.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const far = Math.ceil(Math.hypot(Math.max(x, root.clientWidth - x), Math.max(y, innerHeight - y))) + 2;
  const duration = Math.round(Math.min(1050, Math.max(620, far * 0.62)));
  const easing = "cubic-bezier(.55,0,.15,1)";

  // While the transition runs, its snapshot covers the page and the header loses its
  // hover. Keep it open if it was, so it doesn't fold up and open again.
  const keepOpen = !!bar?.matches(":hover, :has(:focus-visible)");

  if (keepOpen) {
    bar?.setAttribute("data-busy", "true");
  }

  root.classList.add("vt-theme");

  const transition = document.startViewTransition(change);

  transition.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
      { duration, easing, pseudoElement: "::view-transition-new(root)" },
    );

    const ring = document.createElement("i");

    ring.className = "th-ring";
    ring.setAttribute("aria-hidden", "true");
    Object.assign(ring.style, { width: `${far * 2}px`, height: `${far * 2}px`, left: `${x - far}px`, top: `${y - far}px` });
    document.body.append(ring);
    ring.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration, easing, fill: "forwards" });

    const fade = ring.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration, fill: "forwards" });

    fade.onfinish = () => ring.remove();
  }).catch(() => {});

  // A transition cut short (another switch, a navigation) only skips the animation.
  transition.updateCallbackDone.catch(() => {});
  transition.finished.catch(() => {}).finally(() => {
    root.classList.remove("vt-theme");

    if (!keepOpen || !bar) {
      return;
    }

    const release = () => bar.setAttribute("data-busy", String(!!open));
    const box = bar.getBoundingClientRect();
    const over = pointer.x >= box.left && pointer.x <= box.right && pointer.y >= box.top && pointer.y <= box.bottom;

    // The browser takes a moment to find the pointer over the header again once the
    // snapshot is gone: until the pointer next moves, the header stays open if it is
    // still there, rather than folding up and opening again.
    if (over) {
      document.addEventListener("pointermove", release, { once: true });
    }
    else {
      release();
    }
  });
}

document.querySelectorAll<HTMLButtonElement>("[data-theme-pick]").forEach((button) => {
  button.addEventListener("click", () => pickTheme(button.dataset.themePick as Theme, button));
});

prefersDark.addEventListener("change", () => {
  if (root.dataset.theme === "auto") {
    applyTheme("auto");
  }
});

applyTheme((root.dataset.theme as Theme) || "auto");

// A page put back from the browser's back/forward cache shows the theme it was left
// in: one picked since, on another page, is put on it too.
addEventListener("pageshow", (event) => {
  if (!event.persisted) {
    return;
  }

  const [, saved] = tryCatchSync(() => localStorage.getItem("theme"));

  if ((saved === "light" || saved === "dark" || saved === "auto") && saved !== root.dataset.theme) {
    applyTheme(saved);
  }
});

/* ---------- Header menus ---------- */

// Wider than a phone, with a pointer, the controls lie over the header's line from its far
// end (global.css): what shares the line stops short of them by as much as they take at
// rest, which changes with the language and the fonts. Measured only once they rest:
// opened up, or on their way back, they lie over it.
const tools = bar?.querySelector<HTMLElement>(".tools");

if (bar && tools) {
  const measure = () => {
    if (bar.matches(":has(.tools:hover, .tools :focus-visible), [data-busy=\"true\"]")) {
      return;
    }

    const width = tools.offsetWidth;
    const kept = Number.parseFloat(bar.style.getPropertyValue("--tools-rest")) || 0;
    const moving = tools.getAnimations({ subtree: true }).filter(animation => animation.playState === "running");

    // Closing, they only narrow toward where they rest: nothing is pushed aside meanwhile.
    // Measured again once they are still.
    if (!kept || !moving.length || width < kept) {
      bar.style.setProperty("--tools-rest", `${width}px`);
    }

    if (moving.length) {
      Promise.allSettled(moving.map(animation => animation.finished)).then(measure);
    }
  };

  new ResizeObserver(measure).observe(tools);
  tools.addEventListener("transitionend", measure);
}

/**
 * Opens one header menu and closes the other. While a menu is open the header keeps
 * its full controls showing.
 *
 * @param button - The button of the menu to open, or null to close them
 */
function setMenu(button: HTMLButtonElement | null) {
  if (open && open !== button) {
    open.setAttribute("aria-expanded", "false");
    document.getElementById(open.dataset.menu ?? "")?.setAttribute("data-open", "false");
  }

  open = button;

  if (button) {
    button.setAttribute("aria-expanded", "true");
    document.getElementById(button.dataset.menu ?? "")?.setAttribute("data-open", "true");
  }

  bar?.setAttribute("data-busy", String(!!button));
}

document.querySelectorAll<HTMLButtonElement>("[data-menu]").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    setMenu(open === button ? null : button);
  });

  // Keyboard focus leaving the button and its menu closes it.
  button.parentElement?.addEventListener("focusout", (event) => {
    const next = event.relatedTarget as Node | null;

    if (open === button && next && !button.parentElement?.contains(next)) {
      setMenu(null);
    }
  });
});

document.addEventListener("click", (event) => {
  if (open && !(event.target as Element).closest(".menu")) {
    setMenu(null);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && open) {
    const button = open;

    setMenu(null);
    button.focus();
  }
});

// Picking a language remembers it, so the next visit opens in it. Picking the one the
// page is already in changes nothing: the page stays as it is, without loading again,
// and the menu it was picked from closes.
document.querySelectorAll<HTMLAnchorElement>("[data-lang-link]").forEach((link) => {
  link.addEventListener("click", (event) => {
    const code = link.dataset.langLink ?? "en";

    remember("local", "lang", code);

    if (code === document.documentElement.dataset.lang && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      event.preventDefault();

      if (open && link.closest(".menu")) {
        const button = open;

        setMenu(null);
        button.focus();
      }
    }
  });
});

/*
 * ---------- Greeting: "Hi!" in the next language while the page is idle ----------
 *
 * The day's greeting the page opens on moves on to the first hello five seconds after
 * the page opened (once its entrance is over), whatever the visitor is doing. After that, it moves on by itself only
 * once the visitor has left the page alone for a moment
 * (no pointer, scroll, touch or key), every few seconds after that. It holds while the
 * intro is under the cursor, while something else has their attention (a menu, a
 * list, the page out of sight), and with reduced motion. Selecting it moves on at once,
 * and the next change waits its full turn after that.
 */

const hello = document.querySelector<HTMLButtonElement>("[data-hellos]");

/** How long the page must be left alone before the greeting moves on. */
const IDLE = 8000;
/** How long each greeting stays at least. */
const EVERY = 5000;

if (hello) {
  const hellos = JSON.parse(hello.dataset.hellos ?? "[]") as Hello[];
  // The day's greeting the page opened on, set before it was drawn (Home.astro).
  const special = hello.dataset.opening;
  const hint = hello.dataset.hint ?? "";

  const intro = hello.closest<HTMLElement>(".row") ?? hello;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const para = hello.parentElement!;
  let index = 0;
  let hovered = false;
  let active = performance.now();
  let changed = performance.now();

  /** The intro's words, each in its own box (see Home.astro). */
  const words = [...para.querySelectorAll<HTMLElement>(".iw")];

  /**
   * The opening greetings are longer than a word: one too wide to drop beside the text
   * (a share of the line on a wide screen, the whole of it on a phone) is set a size
   * down to fit, on one line.
   */
  const fit = () => {
    if (!special) {
      return;
    }

    hello.style.removeProperty("--drop");
    delete hello.dataset.fit;

    const room = para.clientWidth * (matchMedia("(min-width: 701px)").matches ? 0.62 : 1);

    // Measured clipped to its paragraph (global.css): on one line, a greeting can be
    // wider than a phone's screen.
    para.classList.add("is-fitting");
    hello.style.whiteSpace = "nowrap";

    // The float takes its margins too: on a right-to-left page one of them is a gap
    // after the greeting, which can tip a greeting that just fits onto two lines.
    const style = getComputedStyle(hello);
    const width = hello.getBoundingClientRect().width;
    const margins = Number.parseFloat(style.marginLeft) + Number.parseFloat(style.marginRight);
    const size = Number.parseFloat(style.fontSize);

    hello.style.whiteSpace = "";
    para.classList.remove("is-fitting");

    if (width + margins > room) {
      hello.style.setProperty("--drop", `${(size * (room - margins) / width).toFixed(1)}px`);
      hello.dataset.fit = "";
    }
  };

  // The intro never gets shorter as the greetings change, so what follows it stays put:
  // a shorter greeting leaves room under its words rather than pull the page up under
  // the reader. A new width starts afresh.
  let tallest = 0;
  let heldAt = 0;

  // At a new width the intro wraps anew: what was held no longer applies.
  const release = () => {
    if (para.clientWidth !== heldAt) {
      heldAt = para.clientWidth;
      tallest = 0;
      para.style.removeProperty("min-height");
    }
  };

  const hold = () => {
    release();

    const height = para.getBoundingClientRect().height;

    if (height > tallest) {
      tallest = height;
      para.style.minHeight = `${height}px`;
    }
  };

  addEventListener("resize", release, { passive: true });

  // The page opens on the day's greeting, before its words rise. It shows only once:
  // moving on starts the round of plain hellos at the page's own, which never brings it
  // back.
  if (special) {
    index = -1;
    fit();
    // Fitted again the moment Newsreader is in, before a frame is drawn with it: drawn
    // at the stand-in's size first, the words beside it would wrap anew, then back.
    document.fonts.load(`500 16px "Newsreader Variable"`, hello.textContent ?? "").then(fit, () => {});
    document.fonts.ready.then(fit, () => {});
    addEventListener("resize", fit, { passive: true });
    // And whenever its own size changes for another reason, such as a reader's own
    // letter and word spacing: measured again, a frame later (fitting changes the size
    // being watched), it settles on the size that fits.
    let frame = 0;

    new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    }).observe(hello);
  }

  /**
   * Notes where the intro's words are before the greeting changes, and returns what
   * slides them from there to where they land: along their line if they stay on it,
   * fading in with a little drift if they wrap to another.
   *
   * @returns What plays the slide, once the greeting has changed
   */
  const settle = (): (() => void) => {
    if (reduce || root.dataset.rv === "pre" || !Element.prototype.animate) {
      return () => {};
    }

    const before = words.map(box => box.getBoundingClientRect());

    return () => {
      words.forEach((box, i) => {
        const from = before[i]!;
        const to = box.getBoundingClientRect();
        const dx = from.left - to.left;
        const dy = from.top - to.top;

        box.getAnimations().forEach(animation => animation.cancel());

        if (Math.abs(dy) > 2) {
          // Once the words around have mostly made way, so none crosses another.
          box.animate([{ opacity: 0, transform: `translateX(${Math.sign(dx) * 10}px)` }, { opacity: 1, transform: "none" }], { duration: 340, delay: 300, easing: "cubic-bezier(.2,.75,.15,1)", fill: "backwards" });
        }
        else if (Math.abs(dx) > 0.5) {
          box.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.55,0,.15,1)" });
        }
      });
    };
  };

  /** Shows the greeting in the next language. */
  const next = () => {
    index = (index + 1) % hellos.length;

    const greeting = hellos[index];

    if (!greeting) {
      return;
    }

    // Held at its height before the change, and after it, whichever is taller.
    hold();

    const glide = settle();

    hello.textContent = greeting.text;
    hello.lang = greeting.lang;
    hello.dir = greeting.dir;
    hello.setAttribute("aria-label", `${greeting.text} ${hint}`);
    fit();
    hold();
    hello.dataset.g = index % 2 ? "a" : "b";
    glide();
  };

  // The intro is still coming in: its words rising, the name unfolding.
  const entering = () => root.dataset.rv === "pre"
    || intro.getAnimations({ subtree: true }).some(animation => animation.playState === "running" && !(animation.effect as KeyframeEffect | null)?.target?.matches?.(".iw"));

  const busy = () => hovered
    || document.hidden
    || entering()
    || !!root.dataset.open
    || !!document.querySelector("dialog[open], .menu[data-open='true']")
    || !!intro.querySelector(":focus-visible");

  /**
   * Moves on if the page has been left alone long enough and the greeting has had its
   * turn.
   */
  const tick = () => {
    const now = performance.now();

    // The day's greeting ("Good evening") is not worth the wait for a quiet page: five
    // seconds after the page opened (or once its entrance is over, if that takes longer)
    // it moves on to the round of hellos, though the page is being scrolled or touched.
    // Still not under the cursor, or with something open.
    if (index === -1) {
      if (now - changed >= EVERY && !busy()) {
        next();
        changed = now;
      }

      return;
    }

    if (now - active >= IDLE && now - changed >= EVERY && !busy()) {
      next();
      changed = now;
    }
  };

  const touch = () => {
    active = performance.now();
  };

  ["pointermove", "pointerdown", "wheel", "scroll", "keydown", "touchstart"].forEach((type) => {
    window.addEventListener(type, touch, { passive: true, capture: true });
  });

  hello.addEventListener("click", () => {
    next();
    changed = performance.now();
  });
  intro.addEventListener("pointerenter", () => {
    hovered = true;
  });
  intro.addEventListener("pointerleave", () => {
    hovered = false;
  });

  if (!reduce) {
    window.setInterval(tick, 250);
  }
}

// Printed, the page is a letter (Base.astro): the browser's header, which prints the
// page's title, reads the site's address instead.
let titled = document.title;

addEventListener("beforeprint", () => {
  titled = document.title;
  document.title = "ouss.es";
});
addEventListener("afterprint", () => {
  document.title = titled;
});
