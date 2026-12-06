/** Fetching and text helpers shared by the provider adapters. */

const TIMEOUT_MS = 20_000;
const HEADERS = { "user-agent": "frugal-find (component discovery)" };

export async function getText(url: string): Promise<string> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.text();
}

export async function postJson(url: string, body: unknown): Promise<any> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      ...HEADERS,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  const text = await res.text();
  // A streamable-HTTP MCP server may answer as a single SSE event.
  const json = text.startsWith("{") ? text : (text.match(/^data: (.*)$/m)?.[1] ?? text);
  return JSON.parse(json);
}

/** The HTML entities a browser decodes in text and in a <textarea>. */
export function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

export const stripTags = (html: string) => html.replace(/<[^>]+>/g, "");

/** Removes blank edge lines and the indent every line shares. */
export function dedent(text: string): string {
  const lines = text.replace(/\t/g, "  ").split("\n");
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length));
  return lines.map((l) => l.slice(Number.isFinite(indent) ? indent : 0)).join("\n");
}

/** Words of two letters or more, lowercased, for matching a query. */
export const words = (text: string) => text.toLowerCase().match(/[a-z0-9]{2,}/g) ?? [];

/** How many of the query's words appear in the haystack. */
export function matchScore(query: string, haystack: string): number {
  const hay = haystack.toLowerCase();
  return words(query).filter((w) => hay.includes(w)).length;
}

/** A tag's listed names outrank text matches, earlier names first. */
export function slugBonus(slugs: string[], id: string): number {
  const i = slugs.indexOf(id);
  return i < 0 ? 0 : 3 + (slugs.length - i) / 10;
}
