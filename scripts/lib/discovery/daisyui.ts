/**
 * daisyUI (https://daisyui.com, MIT): class names for common components on
 * Tailwind v4. Its llms.txt carries every component's classes, syntax and
 * rules in one file, so search and fetch both read that.
 *
 * The file is written as instructions to an agent ("always use this"). Here
 * it is data: the frugal skill decides when daisyUI fits.
 */
import type { ComponentProvider, ProviderCandidate, ProviderVariant } from "./types";
import { getText, matchScore, slugBonus } from "./text";

const LLMS = "https://daisyui.com/llms.txt";

export interface DaisySection {
  id: string;
  name: string;
  description: string;
  url: string;
  body: string;
}

/** One section per `### Name` under `## daisyUI components`. */
export function parseSections(llms: string): DaisySection[] {
  const start = llms.indexOf("## daisyUI components");
  if (start < 0) return [];
  const rest = llms.slice(start).split(/^## (?!#)/m)[1] ?? "";
  return rest
    .split(/^### /m)
    .slice(1)
    .map((chunk) => {
      const [name, ...lines] = chunk.split("\n");
      const description = lines.find((l) => l.trim() && !l.startsWith("[")) ?? "";
      const url = chunk.match(/\]\((https:\/\/daisyui\.com\/components\/[^)]+)\)/)?.[1] ?? "";
      return {
        id: name.trim().toLowerCase().replace(/\s+/g, "-"),
        name: name.trim(),
        description: description.trim(),
        url,
        body: `### ${chunk}`.trim(),
      };
    });
}

/** The html fences in a section, titled by the `####` heading they sit under. */
export function sectionVariants(body: string): ProviderVariant[] {
  const variants: ProviderVariant[] = [];
  let heading = "Syntax";
  for (const part of body.split(/^(#### .+)$/m)) {
    if (part.startsWith("#### ")) {
      heading = part.slice(5).trim();
      continue;
    }
    for (const m of part.matchAll(/```html\n([\s\S]*?)```/g)) {
      const n = variants.filter((v) => v.title.startsWith(heading)).length;
      variants.push({ title: n ? `${heading} ${n + 1}` : heading, code: m[1].trimEnd() });
    }
  }
  return variants;
}

let cached: DaisySection[] | undefined;
const sections = async () => (cached ??= parseSections(await getText(LLMS)));

const toCandidate = (s: DaisySection, score: number): ProviderCandidate => ({
  provider: "daisyui",
  id: s.id,
  title: s.name,
  description: s.description,
  url: s.url,
  score,
});

export const daisyui: ComponentProvider = {
  id: "daisyui",
  name: "daisyUI",
  licence: "MIT",

  async search({ text, slugs = [] }) {
    return (await sections())
      .map((s) =>
        toCandidate(s, slugBonus(slugs, s.id) + matchScore(text, `${s.id} ${s.description}`)),
      )
      .filter((c) => c.score > 0);
  },

  async fetch(id) {
    const section = (await sections()).find((s) => s.id === id);
    if (!section) throw new Error(`daisyUI has no component "${id}"`);
    const variants = sectionVariants(section.body);
    return {
      candidate: { ...toCandidate(section, 0), variants: variants.length },
      variants,
      // Class names and rules are the useful part; the fences are templates.
      notes: section.body.replace(/```html\n[\s\S]*?```/g, "").replace(/\n{3,}/g, "\n\n"),
    };
  },
};
