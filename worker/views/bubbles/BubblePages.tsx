import type { FC } from "hono/jsx";
import type { Design } from "@server/lib/bubble-design";
import { button } from "@views/components/button";
import { BubbleDefs, BubbleSvg } from "./BubbleSvg";

export type SavedBubble = { slot: number; value: string; design: Design };

const smallButton =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

/**
 * The visitor's saved bubbles. `editable` (the studio) adds Edit and Pop
 * buttons; elsewhere each bubble links to the studio to edit it. Swapped
 * whole (`#bubble-gallery`) after a save or a pop.
 */
export const BubbleGallery: FC<{ bubbles: SavedBubble[]; max: number; editable?: boolean }> = ({
  bubbles,
  max,
  editable,
}) => (
  <div id="bubble-gallery">
    <BubbleDefs />
    <p class="text-sm text-base-content/70 tabular-nums">
      {bubbles.length} of {max} saved
      {bubbles.length >= max ? " · pop one to make room" : ""}
    </p>
    {bubbles.length ? (
      <ul class="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {bubbles.map(({ slot, value, design }, i) => (
          <li
            class="flex flex-col items-center gap-3 rounded-box bg-base-100 p-4 shadow-sm"
            style={`--i: ${i}`}
          >
            {editable ? (
              <BubbleSvg
                design={design}
                id={`saved-${slot}`}
                label={`Your bubble ${i + 1}`}
                class="bubble-bob size-28"
              />
            ) : (
              <a
                href={`/studio?edit=${slot}`}
                class="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <BubbleSvg
                  design={design}
                  id={`saved-${slot}`}
                  label={`Edit your bubble ${i + 1}`}
                  class="bubble-bob size-28"
                />
              </a>
            )}
            {editable ? (
              <div class="flex gap-1">
                <button
                  type="button"
                  data-edit-slot={String(slot)}
                  data-design={value}
                  class={`${smallButton} hover:bg-base-300`}
                >
                  Edit
                </button>
                <button
                  type="button"
                  hx-post={`/studio/${slot}/delete`}
                  hx-target="#bubble-gallery"
                  hx-swap="outerHTML"
                  hx-confirm="Pop this bubble for good?"
                  class={`${smallButton} text-error hover:bg-error/10`}
                >
                  Pop
                </button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    ) : (
      <div class="mt-4 flex flex-col items-center gap-4 rounded-box border-2 border-dashed border-base-content/20 px-6 py-10 text-center">
        <div
          class="bubble-bob size-20 rounded-full border-2 border-primary/40 bg-primary/10"
          aria-hidden="true"
        ></div>
        <p class="max-w-sm text-pretty text-base-content/70">
          Nothing on the shelf yet. Draw a bubble and it joins the ones floating past.
        </p>
      </div>
    )}
  </div>
);

const TIPS = [
  { title: "Pop", body: "Tap or click any bubble floating past." },
  { title: "Draw", body: "Make your own in the studio. It floats in with the rest." },
  { title: "Pause", body: "The button in the corner stops the float and the sound." },
];

/** The home page: the name as bubble letters, then the visitor's own bubbles. */
export const BubbleHome: FC<{
  name: string;
  tagline?: string;
  bubbles: SavedBubble[];
  max: number;
}> = ({ name, tagline, bubbles, max }) => (
  <>
    <section class="mx-auto max-w-6xl px-4 pt-12 pb-8 sm:pt-20">
      <h1
        aria-label={name}
        class="bubble-letters font-display text-6xl font-bold tracking-tight text-balance sm:text-8xl"
      >
        {[...name].map((ch, i) => (
          <span aria-hidden="true" style={`--i: ${i}`}>
            {ch === " " ? " " : ch}
          </span>
        ))}
      </h1>
      {tagline ? (
        <p class="mt-5 max-w-xl text-lg text-pretty text-base-content/70">{tagline}</p>
      ) : null}
      <div class="mt-8 flex flex-wrap items-center gap-3">
        <a href="/studio" class={`${button("primary")} px-7 text-base`}>
          Draw a bubble
        </a>
      </div>
      <ul class="mt-10 grid gap-3 sm:grid-cols-3">
        {TIPS.map((tip) => (
          <li class="rounded-box bg-base-100/80 p-5 shadow-sm">
            <h2 class="font-display text-lg font-semibold">{tip.title}</h2>
            <p class="mt-1 text-sm text-pretty text-base-content/70">{tip.body}</p>
          </li>
        ))}
      </ul>
    </section>
    <section class="mx-auto max-w-6xl px-4 pb-10" aria-labelledby="your-bubbles">
      <h2 id="your-bubbles" class="font-display text-2xl font-semibold">
        Your bubbles
      </h2>
      <BubbleGallery bubbles={bubbles} max={max} />
    </section>
  </>
);

/** The studio: the drawing island, then the shelf of saved bubbles. */
export const BubbleStudio: FC<{ bubbles: SavedBubble[]; max: number; editSlot?: number }> = ({
  bubbles,
  max,
  editSlot,
}) => {
  const editing = bubbles.find((b) => b.slot === editSlot);
  return (
    <>
      <section class="mx-auto max-w-6xl px-4 pt-10 pb-8">
        <h1 class="font-display text-4xl font-bold text-balance sm:text-5xl">Bubble studio</h1>
        <p class="mt-3 max-w-xl text-pretty text-base-content/70">
          Draw inside the circle. Save it and it floats off to join the others.
        </p>
        <bubble-studio
          class="mt-8 block"
          max-designs={String(max)}
          edit-slot={editing ? String(editing.slot) : undefined}
          edit-design={editing?.value}
        >
          <p class="rounded-box bg-base-100 p-6 text-base-content/70">
            The studio needs JavaScript to draw.
          </p>
        </bubble-studio>
      </section>
      <section class="mx-auto max-w-6xl px-4 pb-10" aria-labelledby="your-bubbles">
        <h2 id="your-bubbles" class="font-display text-2xl font-semibold">
          Your bubbles
        </h2>
        <BubbleGallery bubbles={bubbles} max={max} editable />
      </section>
    </>
  );
};
