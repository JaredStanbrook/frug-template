/**
 * GSAP + HTMX lifecycle manager: the one place GSAP animations are started
 * and torn down, so a design ported from `_sandbox/` keeps working when HTMX
 * swaps the page under it.
 *
 *   registerAnimation("[data-hero]", (el, { gsap }) => {
 *     gsap.from(el.querySelectorAll("h1, p"), { y: 12, opacity: 0, stagger: 0.07 });
 *   });
 *
 * - Each matching element gets its own `gsap.context(fn, el)`, so selector
 *   text inside `fn` is scoped to that element and `revert()` undoes every
 *   tween and ScrollTrigger it made. `fn` may return a cleanup function.
 * - After every swap, contexts whose element has left the DOM are reverted
 *   and new matches are started. An `hx-preserve` element stays connected
 *   through a swap, so its context survives.
 * - GSAP itself is a lazy chunk: a page with no registered match never
 *   downloads it.
 * - Reduced motion: nothing starts, and choosing it mid-visit reverts all.
 *   Content must read correctly with no animation at all.
 * - Boosted navigations use View Transitions (lib/motion.ts). ScrollTrigger's
 *   remembered scroll positions are cleared before each one, so a pin inside
 *   `#main-content` never restores to the old page's offset. Prefer no `pin`
 *   inside a container HTMX swaps with a transition.
 *
 * Use the CSS `data-reveal` system (lib/motion.ts) for plain reveals; reach
 * for this only for timelines, scrubbed scroll and pointer-following
 * (`gsap.quickTo()`).
 */
import type { gsap as Gsap } from "gsap";
import type { ScrollTrigger as ScrollTriggerType } from "gsap/ScrollTrigger";

export type AnimationTools = { gsap: typeof Gsap; ScrollTrigger: typeof ScrollTriggerType };
export type AnimationInit = (el: Element, tools: AnimationTools) => void | (() => void);

const registry = new Map<string, AnimationInit>();
const live = new Map<Element, gsap.Context>();
let tools: Promise<AnimationTools> | undefined;
let loaded: AnimationTools | undefined;

const load = () =>
  (tools ??= Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
    ([{ gsap }, { ScrollTrigger }]) => {
      gsap.registerPlugin(ScrollTrigger);
      return (loaded = { gsap, ScrollTrigger });
    },
  ));

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Revert every context whose element is no longer in the document. */
export const sweep = () => {
  for (const [el, ctx] of live) {
    if (!el.isConnected) {
      ctx.revert();
      live.delete(el);
    }
  }
};

/** Start every registered animation in `root` that is not running yet. */
export const scan = async (root: ParentNode = document) => {
  if (reducedMotion()) return;
  const found: Array<[Element, AnimationInit]> = [];
  for (const [selector, init] of registry) {
    const matches = [...root.querySelectorAll(selector)];
    if ("matches" in root && (root as Element).matches(selector)) matches.unshift(root as Element);
    for (const el of matches) if (!live.has(el)) found.push([el, init]);
  }
  if (found.length === 0) return;

  const t = await load();
  for (const [el, init] of found) {
    // The await above lets a swap land first: skip anything already gone.
    if (live.has(el) || !el.isConnected) continue;
    live.set(
      el,
      t.gsap.context(() => init(el, t), el),
    );
  }
  t.ScrollTrigger.refresh();
};

/** Run `init` on every element matching `selector`, now and after each swap. */
export const registerAnimation = (selector: string, init: AnimationInit) => {
  registry.set(selector, init);
  void scan();
};

/** Revert everything (reduced motion turned on mid-visit). */
export const revertAll = () => {
  for (const ctx of live.values()) ctx.revert();
  live.clear();
};

const afterSwap = () => {
  sweep();
  void scan();
};

if (typeof document !== "undefined") {
  // htmx 2 names the event htmx:afterSwap; htmx 4 renames it htmx:after:swap.
  document.addEventListener("htmx:afterSwap", afterSwap);
  document.addEventListener("htmx:after:swap", afterSwap);
  document.addEventListener("htmx:historyRestore", afterSwap);
  document.addEventListener("htmx:beforeTransition", () => {
    loaded?.ScrollTrigger.clearScrollMemory();
  });
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) =>
    e.matches ? revertAll() : void scan(),
  );
}
