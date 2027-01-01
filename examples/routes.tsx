import type { Context } from "hono";
import type { AppEnv } from "@server/types";
import { sites } from "./sites";

/**
 * /examples and /examples/<site>. Mounted by worker/core/app.tsx under
 * `npm run dev` only, so none of this reaches a deployed worker.
 */
export const renderExample = (c: Context<AppEnv>) => {
  const slug = c.req.param("site");
  if (!slug) return c.render(<ExamplesIndex />, { title: "Examples", noindex: true });

  const site = sites.find((s) => s.slug === slug);
  if (!site) return c.notFound();
  return c.render(site.page(), {
    title: `${site.name} (example)`,
    noindex: true,
    standalone: true,
  });
};

/** The list of example sites, in the template's own look. */
const ExamplesIndex = () => (
  <div class="mx-auto max-w-6xl px-4 py-10">
    <h1 class="text-4xl">Examples</h1>
    <p class="mt-2 max-w-[65ch] text-base-content/70">
      Whole sites rebuilt from the components in <code class="font-mono text-sm">examples/</code>,
      each following a real company's layout with a made-up brand. Only here under{" "}
      <code class="font-mono text-sm">npm run dev</code>. See examples/README.md.
    </p>
    <ul class="mt-10 divide-y border-y">
      {sites.map((site) => (
        <li class="grid gap-2 py-6 md:grid-cols-[11rem_1fr]">
          <a
            href={`/examples/${site.slug}`}
            class="font-display inline-flex min-h-11 items-center self-start text-2xl underline-offset-4 hover:underline"
          >
            {site.name}
          </a>
          <div class="space-y-2">
            <p>
              {site.kind}. Layout after{" "}
              <a href={site.reference} class="underline underline-offset-4">
                {new URL(site.reference).hostname}
              </a>
              .
            </p>
            <p class="text-sm text-base-content/70">{site.sections.join(" · ")}</p>
          </div>
        </li>
      ))}
    </ul>
  </div>
);
