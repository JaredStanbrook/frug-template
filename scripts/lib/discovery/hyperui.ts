/**
 * HyperUI (https://hyperui.dev, MIT): plain HTML + Tailwind v4 sections and
 * application components. Searched through its MCP server, which answers
 * plain JSON-RPC POSTs, so this works whether or not the agent has the server
 * connected (.mcp.json and opencode.json connect it for harnesses that read them).
 */
import type { ComponentProvider, ProviderCandidate, ProviderVariant } from "./types";
import { matchScore, postJson, slugBonus } from "./text";

const MCP = "https://hyperui.dev/mcp";
const SITE = "https://hyperui.dev/components";

let rpcId = 0;
async function callTool(name: string, args: Record<string, unknown>): Promise<string> {
  const reply = await postJson(MCP, {
    jsonrpc: "2.0",
    id: ++rpcId,
    method: "tools/call",
    params: { name, arguments: args },
  });
  if (reply.error) throw new Error(reply.error.message ?? "HyperUI MCP error");
  const text = (reply.result?.content ?? []).map((c: any) => c.text ?? "").join("\n");
  if (reply.result?.isError) throw new Error(text || "HyperUI MCP error");
  return text;
}

/** `- marketing/pricing: Pricing, 4 variants. Description…` lines from search_components. */
export function parseSearch(text: string): Omit<ProviderCandidate, "score">[] {
  const rows: Omit<ProviderCandidate, "score">[] = [];
  for (const line of text.split("\n")) {
    const m = line.match(/^- ([a-z0-9-]+\/[a-z0-9-]+): (.+?), (\d+) variants?\.\s*(.*)$/);
    if (!m) continue;
    rows.push({
      provider: "hyperui",
      id: m[1],
      title: m[2],
      variants: Number(m[3]),
      description: m[4],
      url: `${SITE}/${m[1]}`,
    });
  }
  return rows;
}

/** get_component's Markdown: a `# Title (url)` line, notes, then `## n. Name` + an html fence each. */
export function parseComponent(text: string): { notes: string; variants: ProviderVariant[] } {
  const [head, ...sections] = text.split(/^## (?=\d+\. )/m);
  const notes = head.replace(/^# .*\n/, "").trim();
  const variants = sections.flatMap((section) => {
    const title = section.match(/^\d+\. (.+)$/m)?.[1]?.trim() ?? "";
    const code = section.match(/```html\n([\s\S]*?)```/)?.[1];
    return code ? [{ title, code: code.trimEnd() }] : [];
  });
  return { notes, variants };
}

export const hyperui: ComponentProvider = {
  id: "hyperui",
  name: "HyperUI",
  licence: "MIT",

  async search({ text, slugs = [] }) {
    // HyperUI's own search matches words; a tag's slugs ("marketing/banners"
    // for a hero) are searched by name so they come back with their counts.
    const queries = [...new Set([text, ...slugs.map((s) => s.split("/")[1].replace(/-/g, " "))])];
    const found = new Map<string, ProviderCandidate>();
    for (const query of queries) {
      for (const row of parseSearch(await callTool("search_components", { query }))) {
        const score =
          slugBonus(slugs, row.id) + matchScore(text, `${row.id} ${row.title} ${row.description}`);
        const prev = found.get(row.id);
        if (score > 0 && (!prev || prev.score < score)) found.set(row.id, { ...row, score });
      }
    }
    return [...found.values()];
  },

  async fetch(id) {
    const [category, slug] = id.split("/");
    if (!category || !slug)
      throw new Error(`HyperUI ids look like "marketing/pricing", not "${id}"`);
    const text = await callTool("get_component", { category, slug });
    const { notes, variants } = parseComponent(text);
    const title = text.match(/^# (.+?)(?: \(|$)/m)?.[1] ?? slug;
    return {
      candidate: {
        provider: "hyperui",
        id,
        title,
        description: "",
        variants: variants.length,
        url: `${SITE}/${id}`,
        score: 0,
      },
      variants,
      notes,
    };
  },
};
