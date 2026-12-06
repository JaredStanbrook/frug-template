/**
 * Flowbite (https://flowbite.com, MIT): application components such as
 * navbars, sidebars, tables, dropdowns and modals. Its free marketing blocks
 * do not publish their code, so this adapter covers the components only.
 *
 * Interactions in its examples are wired by Flowbite's own script through
 * `data-*` attributes (`data-accordion`, `data-dropdown-toggle`). Those are
 * replaced when adapting; see the frugal skill's references/discovery.md.
 */
import type { ComponentProvider, ProviderCandidate, ProviderVariant } from "./types";
import { decodeEntities, getText, matchScore, slugBonus, stripTags } from "./text";

const DOCS = "https://flowbite.com/docs/components";
const INDEX = "https://flowbite.com/docs/getting-started/introduction/";

const titleOf = (slug: string) => slug.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Component slugs from the docs navigation. */
export function parseIndex(html: string): string[] {
  return [
    ...new Set([...html.matchAll(/href="\/docs\/components\/([a-z0-9-]+)\/"/g)].map((m) => m[1])),
  ];
}

/**
 * Each example section is an `<h2>` with a `#` anchor, then a preview, then
 * the code as a Shiki block. The first block in a section that is markup
 * (not an install line or a script) is the example.
 */
export function parseExamples(html: string): ProviderVariant[] {
  // Previews contain `<h2>`s of their own (an accordion's questions), so only
  // headings carrying the `#` anchor start a section.
  const headings = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].filter((m) => />#</.test(m[1]));
  const variants: ProviderVariant[] = [];
  headings.forEach((heading, i) => {
    const end = headings[i + 1]?.index ?? html.length;
    const part = html.slice(heading.index, end);
    const title = decodeEntities(stripTags(heading[1])).replace(/#\s*$/, "").trim();
    for (const block of part.matchAll(
      /<code class="(?:block )?shiki-code-block[^"]*"[^>]*>([\s\S]*?)<\/code>/g,
    )) {
      const code = decodeEntities(stripTags(block[1])).trim();
      if (code.startsWith("<") && !code.startsWith("<!--")) {
        variants.push({ title, code });
        break;
      }
    }
  });
  return variants;
}

let cached: string[] | undefined;
const slugs = async () => (cached ??= parseIndex(await getText(INDEX)));

const toCandidate = (slug: string, score: number): ProviderCandidate => ({
  provider: "flowbite",
  id: slug,
  title: titleOf(slug),
  description: `Flowbite ${titleOf(slug).toLowerCase()} component`,
  url: `${DOCS}/${slug}/`,
  score,
});

export const flowbite: ComponentProvider = {
  id: "flowbite",
  name: "Flowbite",
  licence: "MIT",

  async search({ text, slugs: wanted = [] }) {
    return (await slugs())
      .map((slug) => toCandidate(slug, slugBonus(wanted, slug) + matchScore(text, slug)))
      .filter((c) => c.score > 0);
  },

  async fetch(id) {
    const variants = parseExamples(await getText(`${DOCS}/${id}/`));
    if (!variants.length) throw new Error(`No Flowbite examples found for "${id}"`);
    return { candidate: { ...toCandidate(id, 0), variants: variants.length }, variants };
  },
};
