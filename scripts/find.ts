/**
 * Find components in external libraries before building one: HyperUI,
 * daisyUI, Flowbite and Preline, searched live, with the template's own
 * sections listed as the fallback. The design loop's "find before you build"
 * step (frugal skill, references/discovery.md).
 *
 * Usage:
 *   npm run find -- pricing                      # a tag, or any words
 *   npm run find -- "file upload" --source hyperui --limit 8
 *   npm run find -- get hyperui:marketing/pricing             # every variant
 *   npm run find -- get hyperui:marketing/pricing --variant 2
 *
 * `get` writes design/found/<provider>/<id>[-<n>].md: the source URL, licence,
 * the attribution line for the adapted file, and the markup, with the
 * interaction hooks and palette colours that need adapting called out.
 * design/found/ is git-ignored: this is retrieval for the task at hand, not a
 * catalogue. Nothing fetched is ever run.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { parseArgs } from "node:util";
import { discover, providerFor, sourceDocument } from "./lib/discovery";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(ROOT, "design/found");

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    source: { type: "string" },
    limit: { type: "string", default: "5" },
    variant: { type: "string" },
  },
});

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

async function search(text: string) {
  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1) fail("--limit takes a whole number");
  const { candidates, own, errors } = await discover(text, { source: values.source, limit });
  for (const e of errors) console.log(`! ${e.provider}: ${e.message}`);
  if (!candidates.length && !own.length) {
    console.log(`Nothing found for "${text}". Try other words, or a tag such as hero or pricing.`);
    return;
  }
  const width = Math.max(0, ...candidates.map((c) => `${c.provider}:${c.id}`.length)) + 2;
  for (const c of candidates) {
    const count = c.variants ? `${c.variants} variant${c.variants === 1 ? "" : "s"}. ` : "";
    const about = `${count}${c.description}`.slice(0, 100);
    console.log(`${`${c.provider}:${c.id}`.padEnd(width)}${c.title}. ${about}`);
  }
  for (const file of own) console.log(`${"ours".padEnd(width)}${file}`);
  console.log("\nNext: npm run find -- get <provider>:<id> [--variant n]");
}

async function get(ref: string) {
  const at = ref.indexOf(":");
  if (at < 1) fail(`Give a candidate as <provider>:<id>, e.g. hyperui:marketing/pricing`);
  const provider = providerFor(ref.slice(0, at));
  const id = ref.slice(at + 1);
  const source = await provider.fetch(id);
  const all = source.variants.map((_, i) => i + 1);
  const wanted = values.variant ? Number(values.variant) : undefined;
  if (wanted !== undefined && !all.includes(wanted))
    fail(`${ref} has variants 1 to ${all.length}; --variant ${values.variant} is not one of them`);
  const numbers = wanted ? [wanted] : all;

  const date = new Date().toISOString().slice(0, 10);
  const file = join(OUT, provider.id, `${id.replace(/\//g, "-")}${wanted ? `-${wanted}` : ""}.md`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, sourceDocument(provider, source, numbers, date));

  console.log(relative(ROOT, file));
  for (const n of numbers) console.log(`  ${n}. ${source.variants[n - 1].title}`);
}

const [first, ...rest] = positionals;
if (!first)
  fail(
    "Usage: npm run find -- <tag or words>  |  npm run find -- get <provider>:<id> [--variant n]",
  );
await (first === "get" ? get(rest[0] ?? "") : search(positionals.join(" "))).catch((error: Error) =>
  fail(error.message),
);
