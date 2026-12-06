/** Kiln's mark: a kiln's arch with a flame inside. */
export const Mark = () => (
  <svg viewBox="0 0 24 24" class="size-6" aria-hidden="true">
    <path d="M3 21V11a9 9 0 0 1 18 0v10z" class="fill-base-content" />
    <path d="M12 9c2 2.2 3 3.8 3 5.6a3 3 0 0 1-6 0c0-1.8 1-3.4 3-5.6z" class="fill-chart-2" />
  </svg>
);

const tones = {
  1: { fill: "bg-chart-1", tint: "bg-chart-1/25" },
  2: { fill: "bg-chart-2", tint: "bg-chart-2/25" },
  3: { fill: "bg-chart-3", tint: "bg-chart-3/25" },
};

export type Tone = keyof typeof tones;
const bar = "h-2 rounded-full bg-base-content/15";

/** Small app screens for the gallery, drawn in blocks. */
const layouts = {
  list: (t: (typeof tones)[Tone]) => (
    <div class="space-y-2">
      {[0.8, 0.6, 0.7, 0.5].map((w) => (
        <div class="flex items-center gap-2 rounded-md bg-base-100 p-2">
          <span class={`size-3 rounded-full ${t.fill}`}></span>
          <span class={bar} style={`width:${w * 100}%`}></span>
        </div>
      ))}
    </div>
  ),
  calendar: (t: (typeof tones)[Tone]) => (
    <div class="grid grid-cols-7 gap-1">
      {Array.from({ length: 28 }, (_, i) => (
        <div
          class={`aspect-square rounded-sm ${[3, 9, 10, 17, 24].includes(i) ? t.fill : "bg-base-100"}`}
        ></div>
      ))}
    </div>
  ),
  chart: (t: (typeof tones)[Tone]) => (
    <div class="flex h-24 items-end gap-2 rounded-md bg-base-100 p-2">
      {[30, 45, 40, 60, 55, 80, 70].map((h) => (
        <div class={`flex-1 rounded-sm ${t.fill}`} style={`height:${h}%`}></div>
      ))}
    </div>
  ),
};

export type Layout = keyof typeof layouts;

/** A thumbnail of a made-up app: a tinted field and its screen. Decorative. */
export const AppThumb = ({ layout, tone }: { layout: Layout; tone: Tone }) => (
  <div aria-hidden="true" class={`grid aspect-[16/10] place-items-center p-5 ${tones[tone].tint}`}>
    <div class="w-full max-w-56">{layouts[layout](tones[tone])}</div>
  </div>
);
