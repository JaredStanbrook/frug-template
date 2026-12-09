/**
 * The starter home page, plain on purpose: a name and a line, in theme
 * tokens, with no layout or imagery for a new design to anchor on. A real
 * site replaces it with the page that opens on its content (the frugal
 * skill, "Pages open on their content"); the `design` skill builds that page.
 * The template's old landing page is in docs/reference-archive/.
 */
export const Home = ({ name, tagline }: { name: string; tagline?: string }) => (
  <section class="mx-auto max-w-2xl px-4 py-16">
    <h1 class="text-3xl text-balance">{name}</h1>
    {tagline ? <p class="mt-3 text-pretty text-base-content/70">{tagline}</p> : null}
  </section>
);
