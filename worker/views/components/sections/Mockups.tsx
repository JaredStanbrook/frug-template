// Adapted from daisyUI code-mockup #1 (MIT) https://daisyui.com/components/mockup-code/
// Adapted from daisyUI window-mockup #1 (MIT) https://daisyui.com/components/mockup-window/
// Adapted from HyperUI application/code-blocks #3 (MIT) https://hyperui.dev/components/application/code-blocks
import type { Child } from "hono/jsx";

/**
 * Pictures of what a step produces: a terminal or a file, drawn as a window.
 * daisyUI draws the window and its three dots; HyperUI's code block gave the
 * file name in the title bar and the marked lines. daisyUI fills mockup-code
 * with `neutral`, which turns to paper in dark mode, so both are ink on a
 * card here, edged with a hairline like every other box.
 *
 * A phone shows about 32 characters of a line beside the walkthrough's
 * numbers. A CodeWindow scrolls sideways past that, and takes focus so a
 * keyboard can scroll it; keep FileWindow lines short instead.
 */

/** A line of code. `+` lines get the orange mark, `-` lines are dimmed, `ok` is the result. */
export interface CodeLine {
  text: string;
  prefix?: string;
  tone?: "add" | "remove" | "ok" | "dim";
}

const tone = {
  add: "border-chart-2 bg-base-300",
  remove: "border-transparent text-base-content/70",
  ok: "border-transparent font-semibold text-primary",
  dim: "border-transparent text-base-content/70",
};

const Title = ({ children }: { children: Child }) => (
  <figcaption class="absolute top-4 right-4 left-24 truncate font-mono text-sm leading-5 text-base-content/70">
    {children}
  </figcaption>
);

/** A terminal or a diff: one `<pre>` a line, each with daisyUI's prefix column. */
export const CodeWindow = ({ title, lines }: { title: string; lines: CodeLine[] }) => (
  // The text size goes on the lines: the figure's own size spaces daisyUI's dots, as in FileWindow.
  <figure
    tabindex={0}
    class="d-mockup-code border bg-base-100 text-base text-base-content focus-visible:outline-2 focus-visible:outline-primary"
  >
    <Title>{title}</Title>
    {/* The title bar's edge, as FileWindow has: daisyUI's dots are ::before, so this follows them. */}
    <div class="mb-3 border-t" aria-hidden="true"></div>
    {lines.map((line) => (
      <pre
        data-prefix={line.prefix ?? ""}
        class={`border-l-2 text-xs leading-6 sm:text-sm ${line.tone ? tone[line.tone] : "border-transparent"}`}
      >
        <code>{line.text}</code>
      </pre>
    ))}
  </figure>
);

/** A file's contents under a window's title bar. */
export const FileWindow = ({ title, children }: { title: string; children: Child }) => (
  <figure class="d-mockup-window border bg-base-100">
    <Title>{title}</Title>
    <div class="border-t px-5 py-4 font-mono text-xs leading-6 sm:text-sm">{children}</div>
  </figure>
);
