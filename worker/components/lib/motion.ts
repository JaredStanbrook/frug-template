/**
 * Scroll reveals and page transitions. The looks are CSS (worker/index.css,
 * "Motion"); this only decides when. main.ts imports it once, so each
 * listener is added once, however often HTMX swaps the page.
 *
 * An element with `data-reveal` is watched until it scrolls into view, then
 * gets `data-revealed`, which plays the CSS for it and its children. None of
 * it runs unless MOTION_SCRIPT set `data-motion` on <html> first
 * (worker/lib/motion.ts): with reduced motion asked for, nothing is ever
 * hidden, so there is nothing to reveal.
 */
import htmx from "htmx.org";

declare global {
  interface Window {
    /** Read by MOTION_SCRIPT's fallback: true once this module is watching. */
    __motionReady?: boolean;
  }
}

const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const motion = () => root.hasAttribute("data-motion");

const observer =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries, self) => {
          for (const entry of entries) {
            // Also anything already above the screen (a page restored part
            // way down), so scrolling back up finds it settled.
            if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) {
              entry.target.setAttribute("data-revealed", "");
              self.unobserve(entry.target);
            }
          }
        },
        // Just inside the bottom edge: a step starts once it is in view, not
        // as its first pixel appears.
        { rootMargin: "0px 0px -8% 0px" },
      )
    : null;

/** Watch every unrevealed `data-reveal` in `scope`. Watching one twice is harmless. */
const watch = (scope: Document | Element) => {
  if (!observer || !motion()) return;
  if (scope instanceof Element && scope.matches("[data-reveal]:not([data-revealed])")) {
    observer.observe(scope);
  }
  scope
    .querySelectorAll("[data-reveal]:not([data-revealed])")
    .forEach((el) => observer.observe(el));
};

if (observer && motion()) window.__motionReady = true;

// The page itself (this module runs once it is parsed), then whatever HTMX
// brings in: a boosted page, a fragment, a page restored from history.
watch(document);
document.addEventListener("htmx:load", (e) => watch(e.target as Element));
document.addEventListener("htmx:historyRestore", () => watch(document));

// Reduced motion chosen mid-visit: show everything, settled, at once.
reduced.addEventListener("change", () => {
  if (reduced.matches) root.removeAttribute("data-motion");
});

// Page to page, a short cross-fade (the View Transitions API, where the
// browser has it). Only for boosted GET navigations: a fragment (a note
// saved, a form's errors) swaps at once, and so does everything for a
// visitor who asked for reduced motion.
htmx.config.globalViewTransitions = true;
document.addEventListener("htmx:beforeTransition", (e) => {
  const info = (e as CustomEvent).detail ?? {};
  const navigation = info.boosted && info.requestConfig?.verb === "get";
  if (!navigation || reduced.matches) e.preventDefault();
});
