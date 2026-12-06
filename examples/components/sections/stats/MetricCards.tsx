export interface Metric {
  label: string;
  value: string;
  /** "+12% this month": what moved and over what period. */
  change: string;
  /** Points for the small chart, oldest first, any scale. */
  points: number[];
}

/** The points as an SVG polyline across a 100×32 box. */
const sparkline = (points: number[]) => {
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  return points
    .map(
      (p, i) =>
        `${((i / (points.length - 1)) * 100).toFixed(1)},${(30 - ((p - min) / span) * 28).toFixed(1)}`,
    )
    .join(" ");
};

/**
 * A few figures, each with what changed and a small chart of how. The chart
 * is decoration under a figure that already says the number.
 */
export const MetricCards = ({
  title,
  lead,
  metrics,
}: {
  title: string;
  lead?: string;
  metrics: Metric[];
}) => (
  <section class="mx-auto max-w-6xl px-4 py-16 md:py-24">
    <h2 class="font-display text-3xl md:text-4xl">{title}</h2>
    {lead ? <p class="mt-3 max-w-2xl text-base-content/70">{lead}</p> : null}
    <ul class="mt-10 grid gap-4 md:grid-cols-3">
      {metrics.map((m) => (
        <li class="rounded-lg border bg-base-100 p-5">
          <p class="text-sm text-base-content/70">{m.label}</p>
          <p class="font-display mt-2 text-4xl">{m.value}</p>
          <p class="mt-1 text-sm text-base-content/70">{m.change}</p>
          <svg
            viewBox="0 0 100 32"
            preserveAspectRatio="none"
            class="mt-4 h-16 w-full text-chart-1"
            aria-hidden="true"
          >
            <polyline
              points={sparkline(m.points)}
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              vector-effect="non-scaling-stroke"
            />
          </svg>
        </li>
      ))}
    </ul>
  </section>
);
