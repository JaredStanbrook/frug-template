/** One line of a terminal mock: a typed command, output, a success, or a quiet note. */
export interface TerminalLine {
  kind: "cmd" | "out" | "ok" | "dim";
  text: string;
}

const tone = {
  cmd: "text-base-content",
  out: "text-base-content/80",
  ok: "text-primary",
  dim: "text-base-content/70",
};

/** Lines of a terminal session in the mono face. Decorative, like AppWindow. */
export const Terminal = ({
  lines,
  class: className = "",
}: {
  lines: TerminalLine[];
  class?: string;
}) => (
  <pre
    aria-hidden="true"
    class={`overflow-x-auto p-4 font-mono text-[13px] leading-6 ${className}`}
  >
    {lines.map((line) => (
      <div class={tone[line.kind]}>
        {line.kind === "cmd" ? <span class="text-base-content/70">$ </span> : null}
        {line.text}
      </div>
    ))}
  </pre>
);
