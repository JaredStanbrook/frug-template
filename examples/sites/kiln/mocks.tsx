/** Kiln's mark: a kiln's arch with a flame inside. */
export const Mark = () => (
  <svg viewBox="0 0 24 24" class="size-6" aria-hidden="true">
    <path d="M3 21V11a9 9 0 0 1 18 0v10z" class="fill-foreground" />
    <path d="M12 9c2 2.2 3 3.8 3 5.6a3 3 0 0 1-6 0c0-1.8 1-3.4 3-5.6z" class="fill-chart-2" />
  </svg>
);

const tones = {
  1: { fill: "bg-chart-1", tint: "bg-chart-1/25" },
  2: { fill: "bg-chart-2", tint: "bg-chart-2/25" },
  3: { fill: "bg-chart-3", tint: "bg-chart-3/25" },
  4: { fill: "bg-chart-4", tint: "bg-chart-4/25" },
  5: { fill: "bg-chart-5", tint: "bg-chart-5/25" },
};

export type Tone = keyof typeof tones;
const bar = "h-2 rounded-full bg-foreground/15";

/** Six small app screens for the gallery, drawn in blocks. */
const layouts = {
  list: (t: (typeof tones)[Tone]) => (
    <div class="space-y-2">
      {[0.8, 0.6, 0.7, 0.5].map((w) => (
        <div class="flex items-center gap-2 rounded-md bg-card p-2">
          <span class={`size-3 rounded-full ${t.fill}`}></span>
          <span class={bar} style={`width:${w * 100}%`}></span>
        </div>
      ))}
    </div>
  ),
  grid: (t: (typeof tones)[Tone]) => (
    <div class="grid grid-cols-3 gap-2">
      {[1, 0, 0, 0, 1, 0].map((on) => (
        <div class={`aspect-square rounded-md ${on ? t.fill : "bg-card"}`}></div>
      ))}
    </div>
  ),
  calendar: (t: (typeof tones)[Tone]) => (
    <div class="grid grid-cols-7 gap-1">
      {Array.from({ length: 28 }, (_, i) => (
        <div
          class={`aspect-square rounded-sm ${[3, 9, 10, 17, 24].includes(i) ? t.fill : "bg-card"}`}
        ></div>
      ))}
    </div>
  ),
  board: (t: (typeof tones)[Tone]) => (
    <div class="grid grid-cols-3 gap-2">
      {[3, 2, 1].map((n, col) => (
        <div class="space-y-1.5 rounded-md bg-card/60 p-1.5">
          {Array.from({ length: n }, () => (
            <div class={`h-5 rounded ${col === 0 ? t.fill : "bg-card"}`}></div>
          ))}
        </div>
      ))}
    </div>
  ),
  chart: (t: (typeof tones)[Tone]) => (
    <div class="flex h-24 items-end gap-2 rounded-md bg-card p-2">
      {[30, 45, 40, 60, 55, 80, 70].map((h) => (
        <div class={`flex-1 rounded-sm ${t.fill}`} style={`height:${h}%`}></div>
      ))}
    </div>
  ),
  form: (t: (typeof tones)[Tone]) => (
    <div class="space-y-2 rounded-md bg-card p-3">
      <span class={`${bar} block w-1/3`}></span>
      {[0, 1].map(() => (
        <div class="h-5 rounded border border-foreground/15"></div>
      ))}
      <div class={`h-5 w-1/3 rounded ${t.fill}`}></div>
    </div>
  ),
};

export type Layout = keyof typeof layouts;

/** A thumbnail of a made-up app: a tinted field and its screen. Decorative. */
export const AppThumb = ({ layout, tone }: { layout: Layout; tone: Tone }) => (
  <div aria-hidden="true" class={`aspect-[16/10] p-5 ${tones[tone].tint}`}>
    <div class="mx-auto max-w-56">{layouts[layout](tones[tone])}</div>
  </div>
);
