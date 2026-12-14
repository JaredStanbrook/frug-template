import type { FC } from "hono/jsx";
import { raw } from "hono/html";

import {
  PALETTES,
  PALETTE_HUES,
  type Palette,
  type SiteSettings,
} from "@server/schema/settings.schema";
import { button } from "@views/components/button";

const CARD = "rounded-box bg-base-100 p-5 shadow-sm sm:p-6";
const LEGEND = "float-left mb-4 w-full font-display text-xl font-semibold";
const FIELD =
  "flex h-11 w-full rounded-lg border border-base-content/50 bg-base-200 px-4 text-sm placeholder:text-base-content/70 focus:outline-none focus:ring-2 focus:ring-primary";
const HELP = "mt-1 text-xs text-base-content/70";

type NumberKey = {
  [K in keyof SiteSettings]: SiteSettings[K] extends number ? K : never;
}[keyof SiteSettings];
type FlagKey = {
  [K in keyof SiteSettings]: SiteSettings[K] extends boolean ? K : never;
}[keyof SiteSettings];

const Range: FC<{
  name: NumberKey;
  label: string;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  help?: string;
  value: number;
  fallback: number;
}> = ({ name, label, min, max, step = 1, unit = "", help, value, fallback }) => (
  <div class="clear-both">
    <div class="flex items-baseline justify-between gap-4">
      <label for={`s-${name}`} class="text-sm font-medium">
        {label}
      </label>
      <span class="text-sm tabular-nums text-base-content/70">
        <output id={`s-${name}-out`} for={`s-${name}`}>
          {String(value)}
        </output>
        {unit}
      </span>
    </div>
    <div class="flex min-h-11 items-center">
      <input
        type="range"
        id={`s-${name}`}
        name={name}
        min={String(min)}
        max={String(max)}
        step={String(step)}
        value={String(value)}
        data-range
        class="d-range d-range-primary d-range-sm w-full"
      />
    </div>
    <p class={HELP}>
      {help ? `${help} ` : ""}Default {String(fallback)}
      {unit}.
    </p>
  </div>
);

const Toggle: FC<{ name: FlagKey; label: string; help: string; checked: boolean }> = ({
  name,
  label,
  help,
  checked,
}) => (
  <label class="clear-both flex min-h-11 cursor-pointer items-center justify-between gap-4">
    <span>
      <span class="block text-sm font-medium">{label}</span>
      <span class={HELP}>{help}</span>
    </span>
    <input type="checkbox" name={name} checked={checked} class="d-toggle d-toggle-primary" />
  </label>
);

const swatch = (palette: Palette) => {
  const stops = PALETTE_HUES[palette]
    // Every 30°, so a wide range shows all its colours, not just its ends.
    .flatMap(([a, b]) => Array.from({ length: Math.floor((b - a) / 30) + 1 }, (_, i) => a + i * 30))
    .map((h) => `hsl(${h} 90% 70%)`)
    .join(", ");
  return `background: linear-gradient(90deg, ${stops})`;
};

/** /admin/settings: one form, saved whole. */
export const SettingsPage: FC<{ settings: SiteSettings; defaults: SiteSettings }> = ({
  settings: s,
  defaults: d,
}) => (
  <section class="mx-auto max-w-3xl px-4 py-10">
    <h1 class="font-display text-4xl font-bold">Settings</h1>
    <p class="mt-2 text-pretty text-base-content/70">
      Changes reach every visitor on their next page.
    </p>

    <form method="post" action="/admin/settings" class="mt-8 space-y-6">
      <fieldset class={CARD}>
        <legend class={LEGEND}>Site</legend>
        <div class="clear-both space-y-4">
          <div>
            <label for="s-siteName" class="text-sm font-medium">
              Name
            </label>
            <input
              id="s-siteName"
              name="siteName"
              maxlength={40}
              value={s.siteName}
              class={`${FIELD} mt-1`}
            />
            <p class={HELP}>Shown in the title, the header and the footer. Empty uses APP_NAME.</p>
          </div>
          <div>
            <label for="s-tagline" class="text-sm font-medium">
              Tagline
            </label>
            <input
              id="s-tagline"
              name="tagline"
              maxlength={140}
              value={s.tagline}
              class={`${FIELD} mt-1`}
            />
            <p class={HELP}>
              Under the name on the home page, and in search results. Empty uses APP_TAGLINE.
            </p>
          </div>
        </div>
      </fieldset>

      <fieldset class={CARD}>
        <legend class={LEGEND}>Floating bubbles</legend>
        <div class="clear-both space-y-5">
          <Toggle
            name="bubblesEnabled"
            label="Bubbles on"
            help="Off: no bubbles float on any page."
            checked={s.bubblesEnabled}
          />
          <Range
            name="maxBubbles"
            label="Most on screen at once"
            min={1}
            max={60}
            value={s.maxBubbles}
            fallback={d.maxBubbles}
          />
          <Range
            name="spawnSeconds"
            label="A new bubble every"
            min={0.2}
            max={10}
            step={0.1}
            unit="s"
            value={s.spawnSeconds}
            fallback={d.spawnSeconds}
          />
          <Range
            name="minSize"
            label="Smallest"
            min={20}
            max={180}
            unit="px"
            value={s.minSize}
            fallback={d.minSize}
          />
          <Range
            name="maxSize"
            label="Largest"
            min={20}
            max={180}
            unit="px"
            value={s.maxSize}
            fallback={d.maxSize}
          />
          <Range
            name="speed"
            label="Speed"
            min={10}
            max={300}
            unit="px/s"
            value={s.speed}
            fallback={d.speed}
          />
          <Range
            name="wobble"
            label="Wobble"
            min={0}
            max={100}
            unit="%"
            help="How much they wander and squish."
            value={s.wobble}
            fallback={d.wobble}
          />
          <Toggle
            name="collisions"
            label="Bounce off each other"
            help="Off: they pass through one another, and only the screen's edges bounce them."
            checked={s.collisions}
          />
        </div>
      </fieldset>

      <fieldset class={CARD}>
        <legend class={LEGEND}>Colours</legend>
        <div class="clear-both grid grid-cols-2 gap-3 sm:grid-cols-5">
          {PALETTES.map((p) => (
            <label class="flex cursor-pointer flex-col gap-2 rounded-box border-2 border-transparent p-2 has-checked:border-primary has-focus-visible:ring-2 has-focus-visible:ring-primary">
              <input
                type="radio"
                name="palette"
                value={p}
                checked={s.palette === p}
                class="sr-only"
              />
              <span class="h-11 rounded-full" style={swatch(p)}></span>
              <span class="text-center text-sm font-medium capitalize">{p}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset class={CARD}>
        <legend class={LEGEND}>Visitors' bubbles</legend>
        <div class="clear-both space-y-5">
          <Range
            name="customShare"
            label="Chance a new bubble is one they drew"
            min={0}
            max={100}
            unit="%"
            value={s.customShare}
            fallback={d.customShare}
          />
          <Range
            name="maxDesigns"
            label="Drawings each visitor can keep"
            min={1}
            max={6}
            help="Each is kept in a cookie in their browser."
            value={s.maxDesigns}
            fallback={d.maxDesigns}
          />
        </div>
      </fieldset>

      <fieldset class={CARD}>
        <legend class={LEGEND}>Sound</legend>
        <div class="clear-both">
          <Toggle
            name="popSound"
            label="Pop sound"
            help="A soft pop when a bubble bursts. Visitors can still mute it."
            checked={s.popSound}
          />
        </div>
      </fieldset>

      <div class="flex flex-wrap gap-3">
        <button type="submit" class={`${button("primary")} px-8`}>
          Save settings
        </button>
      </div>
    </form>

    <form
      method="post"
      action="/admin/settings/reset"
      hx-confirm="Put every setting back to its default?"
      class="mt-3"
    >
      <button type="submit" class={button("ghost")}>
        Reset to defaults
      </button>
    </form>

    {/* Each slider shows its value as it moves. */}
    <script>
      {raw(`document.querySelectorAll("input[data-range]").forEach((input) => {
        const out = document.getElementById(input.id + "-out");
        input.addEventListener("input", () => { out.value = input.value; });
      });`)}
    </script>
  </section>
);
