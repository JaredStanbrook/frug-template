import { AppWindow } from "../../components/ui/AppWindow";

/** Basalt's mark: three columns of stone, stepped. */
export const Mark = () => (
  <svg viewBox="0 0 24 24" class="size-6 fill-primary" aria-hidden="true">
    <path d="M2 10l3-2 3 2v12H2zM9 6l3-2 3 2v16H9zM16 12l3-2 3 2v10h-6z" />
  </svg>
);

/* The bento pictures: line drawings in the border and accent tokens. Each
   is decorative; the card's own sentence says what the product does. */

export const ColumnsMock = () => (
  <svg viewBox="0 0 200 150" class="mx-auto h-44 w-full max-w-60" fill="none" aria-hidden="true">
    {[
      [30, 60],
      [75, 30],
      [120, 45],
      [165, 75],
    ].map(([x, y]) => (
      <g class="stroke-base-content/50" stroke-width="1.5">
        <path d={`M${x - 18} ${y + 8}l18-10 18 10-18 10z`} class="fill-base-100" />
        <path d={`M${x - 18} ${y + 8}V140M${x + 18} ${y + 8}V140M${x} ${y + 18}V140`} />
      </g>
    ))}
    <path d="M57 38l18-10 18 10-18 10z" class="fill-primary/20 stroke-primary" stroke-width="1.5" />
  </svg>
);

export const AuthMock = () => (
  <div aria-hidden="true" class="grid grid-cols-2 gap-2 font-mono text-xs text-base-content/70">
    {["ana.r@…", "jo.k@…", "••••••", "sam@…", "lee.v@…", "••••••"].map((v) => (
      <span class="truncate rounded-md border bg-base-200 px-2 py-2.5">{v}</span>
    ))}
  </div>
);

export const FunctionsMock = () => (
  <div aria-hidden="true" class="relative h-40">
    <svg viewBox="0 0 200 120" class="absolute inset-0 size-full" fill="none">
      <g class="stroke-base-content/12" stroke-width="1">
        <path d="M0 120a100 100 0 0 1 200 0M30 120a70 70 0 0 1 140 0M60 120a40 40 0 0 1 80 0" />
        <path d="M100 20v100M30 50l70 70M170 50l-70 70" />
      </g>
      <g class="fill-primary">
        <circle cx="100" cy="50" r="3" />
        <circle cx="52" cy="72" r="3" />
        <circle cx="160" cy="88" r="3" />
      </g>
    </svg>
    <span class="relative mx-auto block w-fit rounded-full border bg-base-200 px-3 py-1.5 font-mono text-xs">
      $ basalt fn deploy
    </span>
  </div>
);

const file = (kind: "image" | "doc" | "video") =>
  ({
    image: <path d="M4 16l4-4 3 3 3-3 4 4M5 4h14v16H5z" />,
    doc: <path d="M7 3h7l4 4v14H7zM14 3v4h4" />,
    video: <path d="M3 7h12v10H3zM15 10l5-3v10l-5-3" />,
  })[kind];

export const StorageMock = () => (
  <div aria-hidden="true" class="grid grid-cols-4 gap-2">
    {(["image", "image", "doc", "video", "doc", "image", "video", "doc"] as const).map((k) => (
      <span class="flex aspect-square items-center justify-center rounded-md border bg-base-200">
        <svg
          viewBox="0 0 24 24"
          class="size-5 stroke-base-content/70"
          fill="none"
          stroke-width="1.5"
          stroke-linejoin="round"
        >
          {file(k)}
        </svg>
      </span>
    ))}
  </div>
);

export const RealtimeMock = () => (
  <div
    aria-hidden="true"
    class="relative h-40 rounded-md bg-[linear-gradient(color-mix(in oklab, var(--color-base-content) 12%, transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in oklab, var(--color-base-content) 12%, transparent)_1px,transparent_1px)] bg-[size:20px_20px]"
  >
    <span class="absolute top-8 left-1/2 rounded-full border bg-base-200 px-3 py-1 text-xs">
      •••
    </span>
    <svg
      viewBox="0 0 24 24"
      class="absolute top-14 left-1/3 size-6 fill-base-100 stroke-base-content"
    >
      <path d="M4 3l16 7-7 2-2 7z" stroke-width="1.2" stroke-linejoin="round" />
    </svg>
    <svg
      viewBox="0 0 24 24"
      class="absolute right-8 bottom-6 size-5 fill-primary/30 stroke-primary"
    >
      <path d="M4 3l16 7-7 2-2 7z" stroke-width="1.2" stroke-linejoin="round" />
    </svg>
  </div>
);

export const VectorMock = () => (
  <svg viewBox="0 0 200 140" class="mx-auto h-40 w-full max-w-56" fill="none" aria-hidden="true">
    <g class="stroke-base-content/50" stroke-width="1.2">
      <path d="M100 20l50 25v50l-50 25-50-25V45z" />
      <path d="M50 45l50 25 50-25M100 70v50" />
    </g>
    <g class="fill-primary">
      {[
        [30, 30],
        [170, 40],
        [120, 60],
        [80, 95],
        [160, 110],
        [40, 115],
        [110, 30],
      ].map(([x, y], i) => (
        <circle cx={x} cy={y} r={i % 3 ? 2 : 3.5} />
      ))}
    </g>
  </svg>
);

export const ApiMock = () => (
  <ul aria-hidden="true" class="space-y-2 font-mono text-xs">
    {["rooms", "guests", "bookings", "payments"].map((t) => (
      <li class="flex items-center justify-between gap-2 border-b border-dashed pb-2">
        <span class="rounded border bg-base-200 px-2 py-1 text-base-content/70">{t}</span>
        <span class="truncate rounded-full bg-secondary px-2.5 py-1">/v1/{t}</span>
      </li>
    ))}
  </ul>
);

/* The console tabs: one window, three views. */

const Sidebar = ({ items, active }: { items: string[]; active: number }) => (
  <div class="hidden w-44 shrink-0 space-y-1 border-r p-3 text-xs sm:block">
    {items.map((item, i) => (
      <div
        class={`rounded-md px-2 py-1.5 ${i === active ? "bg-secondary" : "text-base-content/70"}`}
      >
        {item}
      </div>
    ))}
  </div>
);

const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <div class="overflow-hidden">
    <table class="w-full text-left text-xs">
      <thead class="bg-base-300 text-base-content/70">
        <tr>
          {head.map((h) => (
            <th class="border-r px-3 py-2 font-normal last:border-r-0">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody class="font-mono">
        {rows.map((row) => (
          <tr class="border-t">
            {row.map((cell) => (
              <td class="truncate border-r px-3 py-2 last:border-r-0">{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const bookings = [
  ["1041", "R. Moreau", "Garden 2", "3"],
  ["1042", "T. Abiola", "Loft", "1"],
  ["1043", "M. Hale", "Garden 1", "5"],
  ["1044", "S. Varga", "Loft", "2"],
  ["1045", "K. Ito", "Courtyard", "4"],
];

export const TablesMock = () => (
  <AppWindow title="basalt · fernway-prod · tables">
    <div class="flex min-h-80">
      <Sidebar items={["bookings", "guests", "rooms", "payments", "reviews"]} active={0} />
      <div class="min-w-0 flex-1">
        <div class="flex items-center justify-between border-b px-3 py-2 text-xs">
          <span>bookings · 1,284 rows</span>
          <span class="rounded-md border border-primary px-2 py-1 text-primary">Insert row</span>
        </div>
        <Table head={["id", "guest", "room", "nights"]} rows={bookings} />
      </div>
    </div>
  </AppWindow>
);

export const SqlMock = () => (
  <AppWindow title="basalt · fernway-prod · SQL">
    <div class="flex min-h-80">
      <Sidebar items={["Busy rooms", "Late payers", "Monthly revenue"]} active={0} />
      <div class="min-w-0 flex-1">
        <pre class="overflow-hidden border-b p-4 font-mono text-xs leading-relaxed">
          <span class="text-primary">select</span> room, count(*){" "}
          <span class="text-primary">as</span> stays{"\n"}
          <span class="text-primary">from</span> bookings{"\n"}
          <span class="text-primary">where</span> starts_on {">"} now() - interval '30 days'{"\n"}
          <span class="text-primary">group by</span> room <span class="text-primary">order by</span>{" "}
          stays <span class="text-primary">desc</span>;
        </pre>
        <Table
          head={["room", "stays"]}
          rows={[
            ["Loft", "41"],
            ["Garden 1", "37"],
            ["Courtyard", "29"],
          ]}
        />
      </div>
    </div>
  </AppWindow>
);

export const RulesMock = () => (
  <AppWindow title="basalt · fernway-prod · access rules">
    <div class="flex min-h-80">
      <Sidebar items={["bookings", "guests", "rooms", "payments"]} active={0} />
      <ul class="min-w-0 flex-1 divide-y text-xs">
        {[
          ["Guests read their own bookings", "select", true],
          ["Guests make bookings for themselves", "insert", true],
          ["Staff read every booking", "select", true],
          ["Guests cancel their own bookings", "delete", false],
        ].map(([name, op, on]) => (
          <li class="flex items-center justify-between gap-3 px-4 py-3">
            <span class="min-w-0">
              <span class="block truncate">{name}</span>
              <span class="font-mono text-base-content/70">{op}</span>
            </span>
            <span
              class={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 ${on ? "justify-end bg-primary" : "bg-secondary"}`}
            >
              <span class="size-4 rounded-full bg-base-200"></span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  </AppWindow>
);

/** The same few lines in each framework: make a client, read a table. */
export const CodePanel = ({ lines }: { lines: string[] }) => (
  <pre
    tabindex={0}
    class="overflow-x-auto rounded-xl border bg-base-100 p-5 font-mono text-xs leading-relaxed md:text-sm"
  >
    {lines.join("\n")}
  </pre>
);

/** A template's preview: a page sketched in blocks. */
export const TemplateMock = ({ variant }: { variant: "plans" | "inbox" }) => (
  <div aria-hidden="true" class="flex h-40 flex-col justify-center p-6">
    {variant === "plans" ? (
      <div class="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div
            class={`space-y-2 rounded-md border bg-base-100 p-3 ${i === 1 ? "border-primary" : ""}`}
          >
            <div class="h-2 w-1/2 rounded-full bg-base-content/20"></div>
            <div class="h-4 w-2/3 rounded bg-base-content/30"></div>
            <div class={`h-5 rounded ${i === 1 ? "bg-primary" : "bg-secondary"}`}></div>
          </div>
        ))}
      </div>
    ) : (
      <div class="flex gap-3">
        <div class="w-1/3 space-y-2">
          {[1, 0, 0].map((on) => (
            <div
              class={`h-8 rounded-md border ${on ? "border-primary bg-base-100" : "bg-base-100"}`}
            ></div>
          ))}
        </div>
        <div class="flex-1 space-y-2 rounded-md border bg-base-100 p-3">
          <div class="h-2 w-3/4 rounded-full bg-base-content/20"></div>
          <div class="h-2 w-1/2 rounded-full bg-base-content/20"></div>
          <div class="mt-4 flex -space-x-1.5">
            <span class="size-5 rounded-full border-2 border-base-100 bg-primary"></span>
            <span class="size-5 rounded-full border-2 border-base-100 bg-secondary"></span>
          </div>
        </div>
      </div>
    )}
  </div>
);
