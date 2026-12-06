import type { Child } from "hono/jsx";

/**
 * Panel visibility, one class per tab. The panels share one grid cell and
 * the hidden ones are `invisible` (out of the tab order and the accessibility
 * tree), so the section keeps the tallest panel's height and nothing below
 * jumps when the tab changes. Written out in full because Tailwind
 * only builds classes it finds whole in the source: a class put together
 * from `${i}` would never reach the stylesheet. Six is the most a row of
 * tabs should hold.
 */
const shown = [
  "group-has-[[data-tab=t0]:checked]/tabs:visible",
  "group-has-[[data-tab=t1]:checked]/tabs:visible",
  "group-has-[[data-tab=t2]:checked]/tabs:visible",
  "group-has-[[data-tab=t3]:checked]/tabs:visible",
  "group-has-[[data-tab=t4]:checked]/tabs:visible",
  "group-has-[[data-tab=t5]:checked]/tabs:visible",
];

/**
 * One product window with a few views, picked with pill tabs. The tabs are
 * radio buttons, so it needs no script and arrow keys move between them.
 * `name` must be unique on the page. `side` puts the heading and tabs in a
 * column beside the panel (for code samples); the default stacks them.
 */
export const Tabs = ({
  name,
  title,
  muted,
  tabs,
  layout = "stack",
}: {
  name: string;
  title: string;
  /** A second, muted line under the title. */
  muted?: string;
  tabs: { label: string; panel: Child }[];
  layout?: "stack" | "side";
}) => (
  <section
    class={`group/tabs mx-auto max-w-6xl px-4 py-16 md:py-24 ${layout === "side" ? "grid gap-10 lg:grid-cols-[1fr_1.4fr]" : ""}`}
  >
    <div>
      <h2 class="font-display text-3xl text-balance md:text-4xl">
        {title}
        {muted ? <span class="block text-base-content/70">{muted}</span> : null}
      </h2>
      <div role="radiogroup" aria-label={title} class="mt-8 flex flex-wrap gap-2">
        {tabs.map((tab, i) => (
          <label class="inline-flex h-11 cursor-pointer items-center rounded-full border px-5 text-sm text-base-content/70 has-[:checked]:border-base-content has-[:checked]:text-base-content has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary">
            <input type="radio" name={name} data-tab={`t${i}`} checked={i === 0} class="sr-only" />
            {tab.label}
          </label>
        ))}
      </div>
    </div>
    <div class={`grid min-w-0 ${layout === "side" ? "" : "mt-10"}`}>
      {tabs.slice(0, shown.length).map((tab, i) => (
        <div class={`invisible min-w-0 [grid-area:1/1] ${shown[i]}`}>{tab.panel}</div>
      ))}
    </div>
  </section>
);
