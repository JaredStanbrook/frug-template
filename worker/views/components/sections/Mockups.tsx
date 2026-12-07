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
 *
 * Inside a `data-reveal` element (Walkthrough's steps) the lines print
 * themselves once it scrolls into view: a `$` command types, a `+` line is
 * written in one stroke, output lines appear in turn, and the `ok` line
 * settles with a brief wash. Elsewhere, and under reduced motion, they are
 * simply there. Every line is in the page from the start, readable and
 * selectable; only its appearance waits.
 */

/** Milliseconds a typed character takes: `--motion-type` in worker/index.css. */
const TYPE_MS = 28;

/** When the first line starts: once the window itself has begun to rise. */
const FIRST_LINE_MS = 350;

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

/** Hairline edge that darkens under the pointer, shared by both windows. */
const frame = "border bg-base-100 transition-colors duration-200 hover:border-base-content/25";

/**
 * A terminal or a diff: one `<pre>` a line, each with daisyUI's prefix column.
 * `caret` ends it with an idle prompt, as a terminal waits after a command.
 */
export const CodeWindow = ({
  title,
  lines,
  caret = false,
}: {
  title: string;
  lines: CodeLine[];
  caret?: boolean;
}) => {
  // Each line starts when the one before it has finished printing.
  let at = FIRST_LINE_MS;
  const timed = lines.map((line) => {
    const typed = line.prefix === "$";
    const written = line.tone === "add";
    const start = at;
    at += typed ? line.text.length * TYPE_MS + 140 : written ? 300 : 90;
    return { line, start, typed, written };
  });

  return (
    // The text size goes on the lines: the figure's own size spaces daisyUI's dots, as in FileWindow.
    <figure
      tabindex={0}
      class={`d-mockup-code ${frame} text-base text-base-content [--motion-rise:4px] focus-visible:outline-2 focus-visible:outline-primary`}
    >
      <Title>{title}</Title>
      {/* The title bar's edge, as FileWindow has: daisyUI's dots are ::before, so this follows them. */}
      <div class="mb-3 border-t" aria-hidden="true"></div>
      {timed.map(({ line, start, typed, written }) => (
        <pre
          data-prefix={line.prefix ?? ""}
          style={`--i: 0; --d: ${start}ms`}
          class={`reveal border-l-2 text-xs leading-6 sm:text-sm ${line.tone ? tone[line.tone] : "border-transparent"} ${line.tone === "ok" ? "settle" : ""}`}
        >
          <code
            class={typed ? "type-in" : written ? "wipe-in" : undefined}
            style={typed ? `--chars: ${line.text.length}` : undefined}
          >
            {line.text}
          </code>
        </pre>
      ))}
      {caret ? (
        <pre data-prefix="$" style={`--i: 0; --d: ${at}ms`} class="reveal" aria-hidden="true">
          <code>
            <span class="caret text-base-content/70"></span>
          </code>
        </pre>
      ) : null}
    </figure>
  );
};

/** A file's contents under a window's title bar. */
export const FileWindow = ({ title, children }: { title: string; children: Child }) => (
  <figure class={`d-mockup-window ${frame}`}>
    <Title>{title}</Title>
    {/* Its lines appear in turn, like a listing printing (`stagger`). */}
    <div
      class="stagger border-t px-5 py-4 font-mono text-xs leading-6 [--motion-rise:4px] sm:text-sm"
      style={`--d: ${FIRST_LINE_MS}ms`}
    >
      {children}
    </div>
  </figure>
);
