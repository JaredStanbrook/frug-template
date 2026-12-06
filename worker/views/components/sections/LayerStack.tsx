/**
 * Stacked bars, one per layer, each a step stronger than the one above: for
 * "use as much of it as you like". The last bar is filled with `--primary`.
 * The steps are mixes of `--primary` into the card, so they follow the theme.
 * Mixed in oklab, not oklch: a white card has hue 0, and oklch would swing
 * the tint through pink on its way to the primary.
 */
export const LayerStack = ({
  title,
  lead,
  layers,
}: {
  title: string;
  lead?: string;
  layers: { name: string; body: string }[];
}) => (
  <section class="mx-auto max-w-6xl px-4 py-16 md:py-24">
    <h2 class="font-display text-3xl md:text-4xl">{title}</h2>
    {lead ? <p class="mt-3 max-w-2xl text-muted-foreground">{lead}</p> : null}
    <ol class="mt-10 space-y-2">
      {layers.map((layer, i) => {
        const last = i === layers.length - 1;
        const mix = Math.round(((i + 1) / layers.length) * 22);
        return (
          <li
            class={`grid gap-1 rounded-md px-5 py-4 sm:grid-cols-[12rem_1fr] sm:items-center ${
              last ? "bg-primary text-primary-foreground" : "border"
            }`}
            style={
              last
                ? undefined
                : `background: color-mix(in oklab, var(--primary) ${mix}%, var(--card))`
            }
          >
            <span class="font-display text-lg">{layer.name}</span>
            <span class="text-sm">{layer.body}</span>
          </li>
        );
      })}
    </ol>
  </section>
);
