import { AppWindow } from "../../components/ui/AppWindow";

/**
 * Halyard's pictures, in tokens. The mark is a sail: a quarter circle against
 * a mast. Decorative throughout; the text beside each says what it shows.
 */
export const Sail = ({ class: className = "" }: { class?: string }) => (
  <svg viewBox="0 0 100 100" class={`fill-foreground ${className}`} aria-hidden="true">
    <path d="M44 6v78H6C6 42 22 14 44 6Z" />
    <rect x="50" y="6" width="5" height="88" />
    <path d="M61 30c18 8 31 26 33 54H61Z" opacity="0.35" />
  </svg>
);

/** An agent chat waiting for its first message. */
export const ChatMock = () => (
  <AppWindow title="New chat">
    <div class="grid md:grid-cols-[1fr_1.6fr]">
      <div class="hidden border-r p-5 md:block">
        <p class="text-sm font-semibold">Strategy doc</p>
        <div class="mt-4 space-y-2">
          <div class="h-2 w-4/5 rounded-full bg-secondary"></div>
          <div class="h-2 w-3/5 rounded-full bg-secondary"></div>
          <div class="h-2 w-2/3 rounded-full bg-secondary"></div>
        </div>
      </div>
      <div class="space-y-4 p-5 text-sm">
        <p class="text-lg font-semibold">What should we do today?</p>
        <ul class="space-y-2.5 text-muted-foreground">
          <li>↳ Summarise this week's support tickets</li>
          <li>↳ Draft the release notes</li>
          <li>↳ Find slow queries in production</li>
        </ul>
        <div class="rounded-lg border p-3 text-muted-foreground">
          Ask anything, or @ a document…
        </div>
      </div>
    </div>
  </AppWindow>
);

/** A customer's landing page, as a browser window. */
export const BrowserMock = () => (
  <AppWindow title="brightline.example">
    <div class="space-y-4 px-6 py-10 text-center">
      <p class="text-[11px] text-muted-foreground">Brightline Travel</p>
      <p class="text-2xl font-semibold tracking-tight md:text-3xl">
        Every train in Europe, one ticket.
      </p>
      <p class="mx-auto max-w-sm text-sm text-muted-foreground">
        Search 40 operators at once and change your plans up to an hour before you leave.
      </p>
      <div class="flex justify-center gap-2 text-sm">
        <span class="rounded-full bg-primary px-4 py-1.5 text-primary-foreground">Plan a trip</span>
        <span class="rounded-full border px-4 py-1.5">See routes</span>
      </div>
      <div class="mx-auto grid max-w-md grid-cols-3 gap-2 pt-4 text-left text-xs">
        {[
          ["450k", "trips a week"],
          ["40", "operators"],
          ["3.2s", "to search all"],
        ].map(([n, l]) => (
          <div class="rounded-md border p-2">
            <p class="font-semibold">{n}</p>
            <p class="text-muted-foreground">{l}</p>
          </div>
        ))}
      </div>
    </div>
  </AppWindow>
);

/** The deploy log for one push. */
export const DeployMock = () => (
  <AppWindow title="Deployments">
    <ul class="divide-y text-sm">
      {[
        ["main", "Add trip search filters", "Ready", "38s"],
        ["preview/fares", "Show fares in local currency", "Ready", "41s"],
        ["preview/maps", "Swap the map tiles", "Building", "12s"],
      ].map(([branch, msg, state, time]) => (
        <li class="flex items-center gap-4 px-4 py-3">
          <span
            class={`size-2 shrink-0 rounded-full ${state === "Ready" ? "bg-foreground" : "bg-muted-foreground"}`}
          ></span>
          <span class="min-w-0 flex-1">
            <span class="block truncate font-medium">{msg}</span>
            <span class="block font-mono text-xs text-muted-foreground">{branch}</span>
          </span>
          <span class="text-muted-foreground">
            {state} · {time}
          </span>
        </li>
      ))}
    </ul>
  </AppWindow>
);
