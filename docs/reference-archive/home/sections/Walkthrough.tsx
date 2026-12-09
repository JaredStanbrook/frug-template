// Adapted from daisyUI timeline #1 (MIT) https://daisyui.com/components/timeline/
import type { Child } from "hono/jsx";

export interface WalkthroughStep {
  title: string;
  body: Child;
  /** A command to copy or a link, under the text. */
  action?: Child;
  /** What the step produces (a CodeWindow or FileWindow). */
  picture: Child;
}

/**
 * Numbered steps on one line, each with its text and, beside it, what it
 * produces. daisyUI's vertical timeline, compact (everything on one side of
 * the line) and snap-icon (the number at the top of the step, not the
 * middle). The line is a hairline rather than daisyUI's 4px bar.
 *
 * Motion (worker/index.css, "Motion"): each step plays as it scrolls into
 * view. The line draws down to its number, the number, title, text and
 * command rise in turn, then the picture, whose lines print themselves; the
 * line then draws on towards the next step.
 */
export const Walkthrough = ({ steps }: { steps: WalkthroughStep[] }) => (
  <ol class="d-timeline d-timeline-vertical d-timeline-compact d-timeline-snap-icon">
    {steps.map((step, i) => (
      <li data-reveal>
        {i > 0 ? <hr class="draw-y w-px bg-base-content/12" aria-hidden="true" /> : null}
        <div class="d-timeline-middle">
          <span class="reveal flex size-9 items-center justify-center rounded-lg border bg-base-100 font-mono text-sm text-base-content/70">
            {String(i + 1).padStart(2, "0")}
          </span>
        </div>
        <div
          class={`d-timeline-end ms-4 grid grid-cols-1 gap-6 self-start justify-self-stretch md:ms-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10 ${
            i < steps.length - 1 ? "mb-14" : "mb-0"
          }`}
        >
          <div class="space-y-3 pt-1.5">
            <h3 class="reveal text-lg font-semibold" style="--i: 1">
              {step.title}
            </h3>
            <p class="reveal leading-relaxed text-base-content/70" style="--i: 2">
              {step.body}
            </p>
            {step.action ? (
              <div class="reveal pt-2" style="--i: 3">
                {step.action}
              </div>
            ) : null}
          </div>
          <div class="reveal min-w-0" style={`--i: ${step.action ? 4 : 3}`}>
            {step.picture}
          </div>
        </div>
        {i < steps.length - 1 ? (
          <hr class="draw-y w-px bg-base-content/12" style="--d: 320ms" aria-hidden="true" />
        ) : null}
      </li>
    ))}
  </ol>
);
