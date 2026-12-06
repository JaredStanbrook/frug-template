import type { Child } from "hono/jsx";
import { AppWindow } from "../../components/ui/AppWindow";
import { Terminal } from "../../components/ui/Terminal";

/**
 * Kestrel's product pictures, built from tokens rather than screenshots so
 * they follow the theme and stay sharp. Each is decorative (AppWindow hides
 * it from screen readers); the text beside it says what it shows.
 */

/** A soft painted field behind a window, from the theme's three paint tokens. */
export const PaintField = ({
  children,
  class: className = "",
}: {
  children: Child;
  class?: string;
}) => (
  <div
    class={`relative overflow-hidden rounded-xl p-4 sm:p-8 md:p-12 ${className}`}
    style="background: radial-gradient(120% 90% at 0% 0%, var(--paint-b), transparent 60%), radial-gradient(90% 80% at 100% 100%, var(--paint-a), transparent 65%), var(--paint-c)"
  >
    {children}
  </div>
);

const Pill = ({
  children,
  tone = "muted",
}: {
  children: Child;
  tone?: "muted" | "done" | "live";
}) => (
  <span
    class={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
      tone === "live"
        ? "bg-primary text-primary-foreground"
        : tone === "done"
          ? "bg-success/15 text-foreground"
          : "bg-secondary text-secondary-foreground"
    }`}
  >
    {children}
  </span>
);

/** The hero: threads on the left, the agent's plan in the middle, its diff on the right. */
export const EditorMock = () => (
  <AppWindow title="checkout-service">
    <div class="grid grid-cols-[minmax(0,1fr)] text-[13px] md:grid-cols-[13rem_1fr_1.1fr]">
      <div class="hidden space-y-1 border-r bg-muted/60 p-3 md:block">
        <p class="px-2 pb-1 text-[11px] text-muted-foreground">Agents</p>
        {[
          ["Add rate limits to orders", "Ready", "done"],
          ["Fix flaky checkout test", "Running", "live"],
          ["Move settings to one page", "Queued", "muted"],
          ["Upgrade the date library", "Merged", "muted"],
        ].map(([name, state, tone], i) => (
          <div
            class={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 ${i === 0 ? "bg-card shadow-sm" : ""}`}
          >
            <span class="truncate">{name}</span>
            <Pill tone={tone as "muted" | "done" | "live"}>{state}</Pill>
          </div>
        ))}
      </div>
      <div class="space-y-3 p-4">
        <p class="font-medium">Add rate limits to orders</p>
        <p class="rounded-md bg-muted p-2.5 text-muted-foreground">
          Limit POST /api/orders to 20 a minute per account, and tell the client when to retry.
        </p>
        <p class="text-[11px] text-muted-foreground">Plan</p>
        <ul class="space-y-1.5">
          {[
            "Read the order routes and middleware",
            "Add a limiter keyed by account",
            "Return 429 with Retry-After",
            "Write tests for the limit",
          ].map((step) => (
            <li class="flex items-center gap-2">
              <span class="inline-flex size-4 items-center justify-center rounded-full bg-primary text-[9px] text-primary-foreground">
                ✓
              </span>
              {step}
            </li>
          ))}
        </ul>
        <div class="flex gap-2 pt-1">
          <span class="rounded-full bg-primary px-3 py-1 text-[12px] text-primary-foreground">
            Review changes
          </span>
          <span class="rounded-full bg-secondary px-3 py-1 text-[12px]">Ask a follow-up</span>
        </div>
      </div>
      <div class="overflow-hidden border-t font-mono text-[12px] leading-6 md:border-t-0 md:border-l">
        <p class="border-b px-4 py-2 font-sans text-[11px] text-muted-foreground">
          routes/orders.ts · +14 −2
        </p>
        <div class="py-2">
          {[
            [" ", 'import { Hono } from "hono";'],
            ["+", 'import { limit } from "../lib/limit";'],
            [" ", ""],
            ["-", 'orders.post("/", create);'],
            ["+", 'orders.post("/", limit({ perMinute: 20 }), create);'],
            ["+", ""],
            ["+", "// 429 carries Retry-After in seconds"],
            ["+", "export const retryAfter = (ms) =>"],
            ["+", "  Math.ceil(ms / 1000);"],
          ].map(([sign, code]) => (
            <div
              class={`px-4 whitespace-pre ${sign === "+" ? "bg-success/15" : sign === "-" ? "bg-destructive/10 text-muted-foreground" : ""}`}
            >
              <span class="mr-3 text-muted-foreground">{sign}</span>
              {code}
            </div>
          ))}
        </div>
      </div>
    </div>
  </AppWindow>
);

/** A task handed off in a sentence, and the agent's questions back. */
export const HandoffMock = () => (
  <AppWindow title="New agent" class="mx-auto max-w-xl">
    <div class="space-y-3 p-4 text-[13px]">
      <p class="ml-auto max-w-[80%] rounded-lg bg-primary p-3 text-primary-foreground">
        The invoice PDF cuts off long addresses. Fix it and add a test.
      </p>
      <div class="max-w-[85%] space-y-2 rounded-lg bg-muted p-3">
        <p>Found it: the address block has a fixed height. Two options:</p>
        <p class="text-muted-foreground">1. Let the block grow, and push the totals down.</p>
        <p class="text-muted-foreground">2. Keep the height and shrink the font to fit.</p>
      </div>
      <p class="ml-auto w-fit rounded-lg bg-primary px-3 py-2 text-primary-foreground">
        1, please.
      </p>
      <p class="flex items-center gap-2 text-muted-foreground">
        <span class="size-2 motion-safe:animate-pulse rounded-full bg-primary"></span> Writing the
        change and a test…
      </p>
    </div>
  </AppWindow>
);

/** Several agents at once, each on its own machine. */
export const RunsMock = () => (
  <AppWindow title="Agents" class="mx-auto max-w-xl">
    <ul class="divide-y text-[13px]">
      {[
        ["Search results ignore accents", "fix/search-accents", "Ready for review", "done", 100],
        ["Nightly export to the warehouse", "feat/nightly-export", "Running · 6 min", "live", 64],
        ["Dark mode for the settings page", "feat/settings-dark", "Running · 2 min", "live", 30],
        ["Remove the old billing flag", "chore/billing-flag", "Queued", "muted", 0],
      ].map(([title, branch, state, tone, done]) => (
        <li class="space-y-2 p-4">
          <div class="flex items-center justify-between gap-3">
            <span class="font-medium">{title}</span>
            <Pill tone={tone as "muted" | "done" | "live"}>{state}</Pill>
          </div>
          <div class="flex items-center gap-3 text-[12px] text-muted-foreground">
            <span class="font-mono">{branch}</span>
            <span class="h-1 flex-1 overflow-hidden rounded-full bg-secondary">
              <span class="block h-full bg-primary" style={`width: ${done}%`}></span>
            </span>
          </div>
        </li>
      ))}
    </ul>
  </AppWindow>
);

/** The same agent in chat and in the terminal, overlapping. */
export const ToolsMock = () => (
  <div class="relative md:h-[22rem]">
    <AppWindow title="#checkout" class="md:absolute md:top-0 md:left-0 md:w-[62%]">
      <div class="space-y-3 p-4 text-[13px]">
        <p>
          <span class="font-medium">Priya</span> <span class="text-muted-foreground">2m</span>
          <br />
          Can someone make the retry banner say how long to wait?
        </p>
        <p>
          <span class="font-medium">Kestrel</span> <span class="text-muted-foreground">now</span>
          <br />I opened a pull request: the banner now counts down from Retry-After.
        </p>
      </div>
    </AppWindow>
    <AppWindow title="kestrel" class="mt-4 md:absolute md:right-0 md:bottom-0 md:mt-0 md:w-[74%]">
      <Terminal
        lines={[
          { kind: "cmd", text: 'kestrel run "banner counts down"' },
          { kind: "dim", text: "Reading 4 files, 1 search" },
          { kind: "ok", text: "✓ Changed components/RetryBanner.tsx" },
          { kind: "ok", text: "✓ Tests pass (12)" },
          { kind: "out", text: "Pull request #482 opened" },
        ]}
      />
    </AppWindow>
  </div>
);

/** Card pictures: a model list, a code snippet, a review queue. */
export const ModelsMock = () => (
  <ul aria-hidden="true" class="divide-y rounded-lg border bg-background text-[13px]">
    {["Fast · for edits", "Balanced · default", "Deep · for plans", "Your own endpoint"].map(
      (m, i) => (
        <li
          class={`flex items-center justify-between px-3 py-2 ${i === 1 ? "font-medium" : "text-muted-foreground"}`}
        >
          {m}
          {i === 1 ? <span>✓</span> : null}
        </li>
      ),
    )}
  </ul>
);

export const SdkMock = () => (
  <pre
    aria-hidden="true"
    class="overflow-x-auto rounded-lg border bg-background p-3 font-mono text-[12px] leading-5"
  >
    {`const agent = kestrel.agent({
  repo: "acme/checkout",
  task: "Add an audit log",
});
await agent.pullRequest();`}
  </pre>
);

export const ReviewMock = () => (
  <ul aria-hidden="true" class="space-y-2 text-[13px]">
    {[
      ["#482", "Retry banner counts down"],
      ["#479", "Accents in search"],
      ["#475", "Nightly export"],
    ].map(([n, t]) => (
      <li class="flex items-center gap-3 rounded-lg border bg-background px-3 py-2">
        <span class="font-mono text-muted-foreground">{n}</span>
        <span class="truncate">{t}</span>
      </li>
    ))}
  </ul>
);
