import type { Child } from "hono/jsx";
import { Terminal } from "../../components/ui/Terminal";

/** Millrace's pictures, in tokens. Decorative; the text beside each says what it shows. */

/**
 * The page frame: hairlines down both sides of the content column, and a row
 * of ticks along the top of each band, like a ruler.
 */
export const Frame = ({ children }: { children: Child }) => (
  <div class="mx-auto max-w-6xl border-x">{children}</div>
);

export const Ticks = () => (
  <div aria-hidden="true" class="grid h-2 grid-cols-6 border-t">
    {Array.from({ length: 6 }, () => (
      <span class="border-l first:border-l-0"></span>
    ))}
  </div>
);

/**
 * The hero's dot field: a grid of tasks moving down a line, each dot sized by
 * a fixed pattern (no randomness, so every render matches). Every seventh
 * dot is lit in the signal colour.
 */
export const DotField = () => {
  const cols = 44;
  const rows = 9;
  const dots: Child[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const wave = Math.sin(x * 0.45 + y * 0.9) + Math.cos(x * 0.21 - y * 0.6);
      const r = 0.8 + Math.max(0, wave + 0.6) * 0.9;
      const lit = (x * 7 + y * 3) % 23 === 0;
      dots.push(
        <circle
          cx={x * 10 + 5}
          cy={y * 10 + 5}
          r={r.toFixed(2)}
          class={lit ? "fill-chart-1" : "fill-base-content"}
          opacity={lit ? 1 : (0.25 + Math.max(0, wave) * 0.3).toFixed(2)}
        />,
      );
    }
  }
  return (
    <div aria-hidden="true" class="rounded-md border bg-base-100">
      <div class="flex justify-between border-b px-4 py-2 font-mono text-xs text-base-content/70">
        <span>line 04 · checkout</span>
        <span>1,284 tasks today</span>
      </div>
      <svg viewBox={`0 0 ${cols * 10} ${rows * 10}`} class="w-full p-4">
        {dots}
      </svg>
    </div>
  );
};

/** Tools joining the line, each checked, and a bar for how far setup has got. */
export const ConnectMock = () => (
  <div
    aria-hidden="true"
    class="flex h-full min-h-72 items-center justify-center rounded-md bg-base-300 p-6"
  >
    <div class="w-full max-w-sm space-y-4 rounded-md border bg-base-100 p-5">
      <div class="flex gap-3">
        {["Chat", "Issues", "Repo"].map((tool) => (
          <span class="relative rounded-md border px-3 py-2 text-xs">
            {tool}
            <span class="absolute -right-1.5 -bottom-1.5 inline-flex size-4 items-center justify-center rounded-sm bg-chart-1 text-[10px] text-base-200">
              ✓
            </span>
          </span>
        ))}
      </div>
      <div>
        <p class="text-sm font-medium">Let the line learn how you work</p>
        <p class="text-sm text-base-content/70">
          It reads how your tools are set up, then picks its defaults.
        </p>
      </div>
      <div class="h-2 overflow-hidden rounded-sm bg-secondary">
        <div class="h-full w-4/5 bg-chart-1"></div>
      </div>
    </div>
  </div>
);

/** Small terminal pictures for the "everywhere" cards. */
export const LineTerminal = () => (
  <div class="rounded-md border bg-base-200">
    <Terminal
      lines={[
        { kind: "cmd", text: "millrace line run checkout" },
        { kind: "dim", text: "12 tasks · 3 agents" },
        { kind: "ok", text: "✓ 11 merged, 1 needs you" },
      ]}
    />
  </div>
);

export const CliTerminal = () => (
  <div class="rounded-md border bg-base-200">
    <Terminal
      lines={[
        { kind: "cmd", text: 'millrace ask "why did deploy 812 fail?"' },
        { kind: "out", text: "A migration timed out on orders." },
        { kind: "dim", text: "Fix drafted in #4471" },
      ]}
    />
  </div>
);

export const BoardMock = () => (
  <div
    aria-hidden="true"
    class="grid grid-cols-3 gap-2 rounded-md border bg-base-200 p-3 text-[11px]"
  >
    {[
      ["Queued", 4],
      ["Running", 3],
      ["Review", 2],
    ].map(([name, n]) => (
      <div class="space-y-1.5">
        <p class="text-base-content/70">{name}</p>
        {Array.from({ length: n as number }, () => (
          <div class="h-5 rounded-sm bg-secondary"></div>
        ))}
      </div>
    ))}
  </div>
);
