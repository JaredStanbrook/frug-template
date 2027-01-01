import { describe, it, expect } from "vitest";
import { runInNewContext } from "node:vm";

import { MOTION_SCRIPT } from "../worker/core/lib/motion";

/**
 * Motion must never cost a visitor content. Everything the CSS hides until it
 * animates is scoped to `html[data-motion]`, so these pin down when the head
 * script sets it, and that it takes it off again if the client never starts.
 */
const runHead = ({
  reduce = false,
  observer = true,
}: { reduce?: boolean; observer?: boolean } = {}) => {
  const attrs = new Set<string>();
  let timer: (() => void) | undefined;
  const matchMedia = (query: string) => ({
    matches: query.includes("no-preference") ? !reduce : reduce,
  });
  const window: Record<string, unknown> = { matchMedia };
  if (observer) window.IntersectionObserver = function () {};
  runInNewContext(MOTION_SCRIPT, {
    window,
    matchMedia,
    document: {
      documentElement: {
        setAttribute: (name: string) => attrs.add(name),
        removeAttribute: (name: string) => attrs.delete(name),
      },
    },
    setTimeout: (fn: () => void) => (timer = fn),
  });
  return { attrs, window, fallback: () => timer?.() };
};

describe("MOTION_SCRIPT", () => {
  it("turns motion on for a visitor who has not asked for less", () => {
    expect(runHead().attrs.has("data-motion")).toBe(true);
  });

  it("leaves it off under reduced motion, so nothing is ever hidden", () => {
    expect(runHead({ reduce: true }).attrs.has("data-motion")).toBe(false);
  });

  it("leaves it off where the browser cannot watch scrolling", () => {
    expect(runHead({ observer: false }).attrs.has("data-motion")).toBe(false);
  });

  it("takes it off again if the client script never starts", () => {
    const head = runHead();
    head.fallback();
    expect(head.attrs.has("data-motion")).toBe(false);
  });

  it("keeps it once the client script is watching", () => {
    const head = runHead();
    head.window.__motionReady = true;
    head.fallback();
    expect(head.attrs.has("data-motion")).toBe(true);
  });
});
