/**
 * The site's own reference library: sites you pick, captured once into
 * design/references/<name>/ so the agent can study them while it designs.
 *
 * A capture is a full-page screenshot at desktop and phone width, one crop
 * per top-level section (header, each section, footer), and a notes.md whose
 * front matter carries the URL and tags. The agent fills in "Take" (what to
 * borrow: layout, rhythm, density, hierarchy) and "Leave" (their colours,
 * type, copy, images). Tags come from one vocabulary, TAGS in
 * scripts/lib/design.ts, which the pattern recipes in the frugal skill use too.
 *
 * Usage:
 *   npm run ref -- https://example.com/pricing --tags pricing,faq
 *   npm run ref -- https://example.com --name example-home --tags home,nav,footer
 *   npm run ref -- --list            # every reference
 *   npm run ref -- --list pricing    # those tagged pricing
 *
 * Re-capturing a name replaces its screenshots and keeps its notes.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { allowPageEvaluate, launchChromium, SIZES } from "./lib/browser";
import { ALL_TAGS, readFrontMatter, slug, writeFrontMatter } from "./lib/design";

const ROOT = new URL("..", import.meta.url).pathname;
const REFS = join(ROOT, "design/references");

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    list: { type: "boolean", default: false },
    name: { type: "string" },
    tags: { type: "string", default: "" },
  },
});

function listReferences(tag?: string) {
  const rows = (existsSync(REFS) ? readdirSync(REFS) : [])
    .filter((name) => existsSync(join(REFS, name, "notes.md")))
    .map((name) => {
      const { data, body } = readFrontMatter(readFileSync(join(REFS, name, "notes.md"), "utf8"));
      const tags = Array.isArray(data.tags) ? data.tags : [];
      // The first line written under "## Take", if anyone has written one.
      const take = body
        .split(/^## Take\s*$/m)[1]
        ?.split(/^## /m)[0]
        .split("\n")
        .map((l) => l.replace(/^[-*]\s*/, "").trim())
        .find((l) => l && !l.startsWith("<!--"));
      return { name, tags, url: String(data.url ?? ""), take };
    })
    .filter((r) => !tag || r.tags.includes(tag));
  if (rows.length === 0) {
    console.log(tag ? `No references tagged "${tag}".` : "No references yet.");
    return;
  }
  for (const r of rows) {
    console.log(`${r.name}  [${r.tags.join(", ")}]  ${r.url}`);
    console.log(
      `  design/references/${r.name}/${r.take ? `  Take: ${r.take}` : "  (notes not written)"}`,
    );
  }
}

/**
 * Halve a full-page desktop shot when sharp is on disk (Miniflare brings it
 * in as a dev dependency). The section crops keep full detail; the whole page
 * is there for overall rhythm, which reads fine at half size.
 */
async function shrink(file: string, width: number) {
  let sharp: any;
  try {
    sharp = createRequire(import.meta.url)("sharp");
  } catch {
    return;
  }
  const buffer = await sharp(file).resize({ width }).jpeg({ quality: 60 }).toBuffer();
  writeFileSync(file, buffer);
}

const NOTES = (name: string) => `# ${name}

Screens: page.desktop.jpg, page.phone.jpg, and sections/NN.jpg from the top
of the page down.

## Take

<!-- What to borrow, one line each, naming the file: layout, rhythm, density, hierarchy, how an interaction works. -->

## Leave

<!-- What not to copy: their colours, type, copy, logos and images, and anything that fights design/brand.md. -->
`;

async function capture(url: string) {
  const name = values.name ? slug(values.name) : slug(url);
  const tags = values
    .tags!.split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const unknown = tags.filter((t) => !ALL_TAGS.includes(t));
  if (unknown.length) {
    console.warn(
      `Not in the shared tag list: ${unknown.join(", ")}. Known: ${ALL_TAGS.join(", ")}.`,
    );
  }

  const dir = join(REFS, name);
  rmSync(join(dir, "sections"), { recursive: true, force: true });
  mkdirSync(join(dir, "sections"), { recursive: true });

  const browser = await launchChromium();
  let sections = 0;
  for (const size of ["desktop", "phone"] as const) {
    const context = await browser.newContext({
      viewport: SIZES[size],
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      ignoreHTTPSErrors: true,
    });
    await allowPageEvaluate(context);
    const page = await context.newPage();
    // Pages that stream video or poll analytics never go quiet, so waiting
    // for "networkidle" alone timed out on them. Wait for load, then give
    // the network a few seconds to settle if it will.
    await page.goto(url, { waitUntil: "load", timeout: 45_000 });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});

    // A cookie banner would sit on every crop: press its accept button if it has one.
    await page
      .getByRole("button", { name: /^(accept|accept all|allow all|agree|i agree|got it|ok)$/i })
      .first()
      .click({ timeout: 1500 })
      .catch(() => {});

    // Scroll through once so lazy images load, then back to the top.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight && y < 40_000; y += innerHeight) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      scrollTo(0, 0);
    });
    await page.waitForTimeout(400);

    // JPEG keeps a long page small enough to commit; the agent reads it the same.
    await page.screenshot({
      path: join(dir, `page.${size}.jpg`),
      fullPage: true,
      type: "jpeg",
      quality: 60,
    });

    if (size === "desktop") {
      await shrink(join(dir, "page.desktop.jpg"), 640);
      // The page's sections, in order. A block taller than a screen and a half
      // that is a stack of blocks is split into them, stepping down through
      // wrappers that hold only one; anything shorter is a section as it is.
      // Navigation counts from 40px tall, anything else from 120px.
      sections = await page.evaluate(() => {
        const big = (el: Element) => {
          const r = el.getBoundingClientRect();
          const min = el.matches("header, nav, [role=banner], [role=navigation]") ? 40 : 120;
          return r.height >= min && r.width >= innerWidth * 0.6;
        };
        // A `display: contents` wrapper has no box of its own: look through it.
        const kids = (el: Element): Element[] =>
          [...el.children].flatMap((c) =>
            getComputedStyle(c).display === "contents" ? kids(c) : [c],
          );
        const blocks = (el: Element) => kids(el).filter(big);
        const split = (el: Element, depth: number): Element[] => {
          let inner = blocks(el);
          for (let i = 0; i < 8 && inner.length === 1; i++) inner = blocks(inner[0]);
          const tall = el.getBoundingClientRect().height > innerHeight * 1.5;
          return (el === document.body || tall) && depth < 4 && inner.length > 1
            ? inner.flatMap((child) => split(child, depth + 1))
            : [el];
        };
        const picked = split(document.body, 0).slice(0, 24);
        picked.forEach((el, i) => el.setAttribute("data-ref-section", String(i + 1)));
        return picked.length;
      });
      for (let i = 1; i <= sections; i++) {
        await page
          .locator(`[data-ref-section="${i}"]`)
          .screenshot({
            path: join(dir, "sections", `${String(i).padStart(2, "0")}.jpg`),
            type: "jpeg",
            quality: 60,
          })
          .catch(() => {});
      }
    }
    await context.close();
  }
  await browser.close();

  const notesFile = join(dir, "notes.md");
  const existing = existsSync(notesFile)
    ? readFrontMatter(readFileSync(notesFile, "utf8"))
    : { data: {}, body: NOTES(name) };
  const keptTags = Array.isArray(existing.data.tags) ? existing.data.tags : [];
  writeFileSync(
    notesFile,
    writeFrontMatter(
      {
        ...existing.data,
        url,
        captured: new Date().toISOString().slice(0, 10),
        tags: [...new Set([...keptTags, ...tags])],
      },
      existing.body,
    ),
  );
  console.log(
    `Captured ${url} into design/references/${name}/ (2 pages, ${sections} sections).\n` +
      "Look at the screenshots, then write Take and Leave in notes.md.",
  );
}

if (values.list) listReferences(positionals[0]);
else if (positionals[0]) await capture(positionals[0]);
else {
  console.error(
    "Usage: npm run ref -- <url> [--name <name>] [--tags a,b]  |  npm run ref -- --list [tag]",
  );
  process.exit(1);
}
