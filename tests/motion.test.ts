import { describe, it, expect } from "vitest";
import { runInNewContext } from "node:vm";

import { MOTION_SCRIPT } from "../worker/lib/motion";
import { CodeWindow } from "../worker/views/components/sections/Mockups";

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

describe("CodeWindow print order", () => {
  const html = String(
    CodeWindow({
      title: "log",
      caret: true,
      lines: [
        { prefix: "$", text: "npm run build" },
        { prefix: ">", tone: "dim", text: "done" },
        { prefix: "+", tone: "add", text: '"name": "my-site",' },
        { prefix: "✓", tone: "ok", text: "Live" },
      ],
    }),
  );
  const delays = [...html.matchAll(/--d: (\d+)ms/g)].map((m) => Number(m[1]));

  it("starts each line after the one before it", () => {
    expect(delays).toHaveLength(5); // four lines and the caret
    for (let i = 1; i < delays.length; i++) expect(delays[i]).toBeGreaterThan(delays[i - 1]);
  });

  it("types a command for as many steps as it has characters", () => {
    expect(html).toContain('class="type-in" style="--chars: 13"');
  });

  it("writes an added line, and settles the result line", () => {
    expect(html).toContain('class="wipe-in"');
    expect(html).toMatch(/class="[^"]*\bsettle\b/);
  });
});
