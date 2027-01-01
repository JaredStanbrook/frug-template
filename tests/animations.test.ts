import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * The GSAP lifecycle manager (worker/core/components/lib/animations.ts): one
 * context per element, reverted once the element leaves the DOM, never
 * started twice, and never started under reduced motion.
 */
const reverted: string[] = [];
const refresh = vi.fn();
vi.mock("gsap", () => ({
  gsap: {
    registerPlugin: () => {},
    context: (fn: () => void, el: { id: string }) => {
      fn();
      return { revert: () => reverted.push(el.id) };
    },
  },
}));
vi.mock("gsap/ScrollTrigger", () => ({ ScrollTrigger: { refresh } }));

let reduce = false;
vi.stubGlobal("matchMedia", () => ({ matches: reduce, addEventListener: () => {} }));
const documentEvents = new EventTarget();
let matches: FakeEl[] = [];
vi.stubGlobal("document", Object.assign(documentEvents, { querySelectorAll: () => matches }));

const { registerAnimation, scan, sweep, revertAll } =
  await import("../worker/core/components/lib/animations");

type FakeEl = { id: string; isConnected: boolean };
const el = (id: string): FakeEl => ({ id, isConnected: true });
const rootWith = (els: FakeEl[]) => ({ querySelectorAll: () => els }) as unknown as ParentNode;

describe("registerAnimation lifecycle", () => {
  const started: string[] = [];
  registerAnimation(".x", (node) => void started.push((node as unknown as FakeEl).id));

  beforeEach(() => {
    revertAll();
    started.length = 0;
    reverted.length = 0;
    reduce = false;
    matches = [];
  });

  it("starts each element once, however often it is scanned", async () => {
    const a = el("a");
    await scan(rootWith([a]));
    await scan(rootWith([a]));
    expect(started).toEqual(["a"]);
    expect(refresh).toHaveBeenCalled();
  });

  it("reverts only the contexts whose element left the DOM", async () => {
    const gone = el("gone");
    const kept = el("kept"); // an hx-preserve element stays connected
    await scan(rootWith([gone, kept]));
    gone.isConnected = false;
    sweep();
    expect(reverted).toEqual(["gone"]);
  });

  it("starts existing matches and sweeps and scans on the htmx 4 swap event", async () => {
    const first = el("first");
    const next = el("next");
    matches = [first];
    registerAnimation(".x", (node) => void started.push((node as unknown as FakeEl).id));
    await vi.waitFor(() => expect(started).toEqual(["first"]));

    first.isConnected = false;
    matches = [next];
    documentEvents.dispatchEvent(new Event("htmx:after:swap"));
    await vi.waitFor(() => expect(started).toEqual(["first", "next"]));
    expect(reverted).toEqual(["first"]);
  });

  it("starts nothing under reduced motion", async () => {
    reduce = true;
    await scan(rootWith([el("r")]));
    expect(started).toEqual([]);
  });

  it("skips an element swapped out before GSAP loaded", async () => {
    const late = el("late");
    const pending = scan(rootWith([late]));
    late.isConnected = false;
    await pending;
    expect(started).toEqual([]);
  });
});
