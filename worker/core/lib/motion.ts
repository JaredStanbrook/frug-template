// worker/core/lib/motion.ts
//
// Motion is opt-in per visit. MOTION_SCRIPT, in every page's head, sets
// `data-motion` on <html> before the first paint, and only when the visitor
// has not asked for reduced motion and the browser can watch scrolling.
// Every rule that hides something until it animates is scoped to that
// attribute (worker/index.css, "Motion"), so without it (reduced motion, no
// script, an old browser, a screenshot) the page renders settled, with
// nothing hidden.
//
// The client bundle (worker/core/components/lib/motion.ts) sets
// `window.__motionReady` once it is watching. If it has not after three
// seconds (a failed download, a script error), the attribute comes off again
// and everything shows: content never waits on an animation that cannot run.

export const MOTION_SCRIPT = `(function () {
  var root = document.documentElement;
  if (!window.matchMedia || !matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
  if (!("IntersectionObserver" in window)) return;
  root.setAttribute("data-motion", "");
  setTimeout(function () {
    if (!window.__motionReady) root.removeAttribute("data-motion");
  }, 3000);
})()`;
