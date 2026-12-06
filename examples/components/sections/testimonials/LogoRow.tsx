import type { Child } from "hono/jsx";

/** A row of customer marks under one quiet caption. Pass `Wordmark`s, or a site's real logos. */
export const LogoRow = ({ caption, children }: { caption?: string; children: Child }) => (
  <section class="mx-auto max-w-6xl px-4 py-10">
    {caption ? <p class="mb-6 text-center text-sm text-muted-foreground">{caption}</p> : null}
    <div class="flex flex-wrap items-center justify-center gap-x-12 gap-y-6 md:justify-between">
      {children}
    </div>
  </section>
);
