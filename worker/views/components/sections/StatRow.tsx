/** A few large figures in a row, split by hairlines, each with what it counts. */
export const StatRow = ({ stats }: { stats: { value: string; label: string }[] }) => (
  <section class="mx-auto max-w-6xl px-4 py-12">
    <dl class="grid divide-y border-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {stats.map((s) => (
        <div class="flex flex-col-reverse gap-1 py-8 sm:px-8 sm:first:pl-0">
          <dt class="text-sm text-muted-foreground">{s.label}</dt>
          <dd class="font-display text-6xl text-primary">{s.value}</dd>
        </div>
      ))}
    </dl>
  </section>
);
