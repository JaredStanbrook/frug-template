/**
 * Preline UI (https://preline.co): components, plus free marketing sections
 * (heroes, features, pricing, FAQ, blog, team, footers). Dual licence: MIT
 * and the Preline UI Fair Use License, which asks that anything redistributed
 * carry both licences and a link to https://github.com/htmlstreamofficial/preline.
 * THIRD-PARTY-NOTICES.md holds them.
 *
 * Interactions in its examples are wired by Preline's script through `hs-*`
 * classes and `data-hs-*` attributes. Those are replaced when adapting.
 */
import type { ComponentProvider, ProviderCandidate, ProviderVariant } from "./types";
import { decodeEntities, dedent, getText, matchScore, slugBonus } from "./text";

const SITE = "https://preline.co";
const INDEX = `${SITE}/docs/index.html`;

/** Marketing section pages, checked by hand: Preline publishes no index of them. */
const SECTION_PAGES: Record<string, string> = {
  "examples/hero-sections": "Hero sections",
  "blocks/marketing/feature-sections": "Feature sections",
  "examples/pricing-sections": "Pricing sections",
  "examples/faq-sections": "FAQ sections",
  "examples/blog-sections": "Blog sections",
  "examples/team-sections": "Team sections",
  "examples/footers": "Footers",
};

const pageUrl = (id: string) =>
  id.startsWith("blocks/") ? `${SITE}/${id}/` : `${SITE}/${id}.html`;

const titleOf = (id: string) =>
  SECTION_PAGES[id] ??
  id
    .split("/")
    .pop()!
    .replace(/-/g, " ")
    .replace(/^./, (c) => c.toUpperCase());

/** Component pages from the docs navigation, as `docs/components/<slug>` ids. */
export function parseIndex(html: string): string[] {
  const slugs = [...html.matchAll(/docs\/components\/([a-z0-9-]+)\.html"/g)].map((m) => m[1]);
  return [...new Set(slugs)].map((s) => `docs/components/${s}`);
}

/**
 * Every example's markup sits in a hidden `<textarea id="<name>-tab-html-markup">`
 * (text, so a browser decodes its entities). The name doubles as the title.
 */
export function parseExamples(html: string): ProviderVariant[] {
  return [
    ...html.matchAll(/<textarea id="([^"]+)-tab-html-markup"[^>]*>([\s\S]*?)<\/textarea>/g),
  ].map((m) => ({
    title: m[1].replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()),
    code: dedent(decodeEntities(m[2])),
  }));
}

let cached: string[] | undefined;
const ids = async () =>
  (cached ??= [...Object.keys(SECTION_PAGES), ...parseIndex(await getText(INDEX))]);

const toCandidate = (id: string, score: number): ProviderCandidate => ({
  provider: "preline",
  id,
  title: titleOf(id),
  description: id.startsWith("docs/") ? "Preline component" : "Preline marketing sections",
  url: pageUrl(id),
  score,
});

export const preline: ComponentProvider = {
  id: "preline",
  name: "Preline UI",
  licence: "MIT + Preline UI Fair Use License",

  async search({ text, slugs = [] }) {
    return (await ids())
      .map((id) => toCandidate(id, slugBonus(slugs, id) + matchScore(text, `${id} ${titleOf(id)}`)))
      .filter((c) => c.score > 0);
  },

  async fetch(id) {
    const variants = parseExamples(await getText(pageUrl(id)));
    if (!variants.length) throw new Error(`No Preline examples found for "${id}"`);
    return { candidate: { ...toCandidate(id, 0), variants: variants.length }, variants };
  },
};
