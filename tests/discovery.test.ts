import { describe, it, expect } from "vitest";

import * as hyperuiParse from "../scripts/lib/discovery/hyperui";
import * as daisyParse from "../scripts/lib/discovery/daisyui";
import * as flowbiteParse from "../scripts/lib/discovery/flowbite";
import * as prelineParse from "../scripts/lib/discovery/preline";
import {
  attribution,
  interactionHooks,
  paletteClasses,
  sourceDocument,
  tagFor,
  TAG_SLUGS,
} from "../scripts/lib/discovery";
import { dedent, decodeEntities } from "../scripts/lib/discovery/text";
import { TAGS } from "../scripts/lib/design";

/**
 * The parsers behind `npm run find`, against excerpts shaped like what each
 * library serves. No network: a library changing its pages shows up as
 * `npm run find` returning nothing, and these tests say which parser to fix.
 */

describe("HyperUI", () => {
  it("reads search results from the MCP server", () => {
    const rows = hyperuiParse.parseSearch(
      [
        "- marketing/pricing: Pricing, 4 variants. Pricing components built with Tailwind CSS.",
        "- templates/pricing-page: Pricing Page, 1 variants. A pricing page template.",
        "not a result",
      ].join("\n"),
    );
    expect(rows.map((r) => [r.id, r.title, r.variants])).toEqual([
      ["marketing/pricing", "Pricing", 4],
      ["templates/pricing-page", "Pricing Page", 1],
    ]);
    expect(rows[0].url).toBe("https://hyperui.dev/components/marketing/pricing");
  });

  it("splits a component into its variants", () => {
    const { notes, variants } = hyperuiParse.parseComponent(
      [
        "# FAQs (https://hyperui.dev/components/marketing/faqs)",
        "",
        "Tailwind CSS v4, plain HTML.",
        "",
        "## 1. Base with chevrons",
        "```html",
        '<details class="group">one</details>',
        "```",
        "",
        "## 2. Divided",
        "```html",
        "<div>two</div>",
        "```",
      ].join("\n"),
    );
    expect(notes).toBe("Tailwind CSS v4, plain HTML.");
    expect(variants).toEqual([
      { title: "Base with chevrons", code: '<details class="group">one</details>' },
      { title: "Divided", code: "<div>two</div>" },
    ]);
  });
});

describe("daisyUI", () => {
  const llms = [
    "# daisyUI 5",
    "## daisyUI 5 colors",
    "### daisyUI color names",
    "Not a component.",
    "## daisyUI components",
    "",
    "### Card",
    "Use cards to group and show content.",
    "",
    "[Card documentation](https://daisyui.com/components/card/)",
    "",
    "#### Class names",
    "- component: `card`",
    "",
    "#### Syntax",
    "```html",
    '<div class="card">{CONTENT}</div>',
    "```",
    "",
    "### Radial progress",
    "Shows progress in a circle.",
    "",
    "[Radial progress documentation](https://daisyui.com/components/radial-progress/)",
  ].join("\n");

  it("reads one section per component, and only components", () => {
    const sections = daisyParse.parseSections(llms);
    expect(sections.map((s) => [s.id, s.name, s.description, s.url])).toEqual([
      [
        "card",
        "Card",
        "Use cards to group and show content.",
        "https://daisyui.com/components/card/",
      ],
      [
        "radial-progress",
        "Radial progress",
        "Shows progress in a circle.",
        "https://daisyui.com/components/radial-progress/",
      ],
    ]);
  });

  it("titles each html fence by the heading it sits under", () => {
    const [card] = daisyParse.parseSections(llms);
    expect(daisyParse.sectionVariants(card.body)).toEqual([
      { title: "Syntax", code: '<div class="card">{CONTENT}</div>' },
    ]);
  });
});

describe("Flowbite", () => {
  it("lists components from the docs navigation", () => {
    const html =
      '<a href="/docs/components/accordion/">A</a><a href="/docs/components/navbar/">N</a>' +
      '<a href="/docs/components/accordion/">again</a><a href="/docs/forms/input/">no</a>';
    expect(flowbiteParse.parseIndex(html)).toEqual(["accordion", "navbar"]);
  });

  it("takes the first markup block of each anchored section", () => {
    const shiki = (code: string) =>
      `<code class="shiki-code-block dark:x"><span class="line">${code}</span></code>`;
    const html = [
      '<h2 id="default">Default accordion <a href="#default">#</a></h2>',
      // A preview's own heading must not start a section.
      "<h2>What is Flowbite?</h2>",
      shiki("&lt;div id=&#34;accordion&#34; data-accordion=&#34;collapse&#34;&gt;&lt;/div&gt;"),
      shiki("&lt;div&gt;second block, same section&lt;/div&gt;"),
      '<h2 id="js">JavaScript behaviour <a href="#js">#</a></h2>',
      shiki("// Install Flowbite: npm install flowbite"),
      shiki("&lt;!-- Install: npm install something --&gt;"),
    ].join("\n");
    expect(flowbiteParse.parseExamples(html)).toEqual([
      { title: "Default accordion", code: '<div id="accordion" data-accordion="collapse"></div>' },
    ]);
  });
});

describe("Preline", () => {
  it("lists component pages from the docs navigation", () => {
    const html =
      '<a href="../docs/components/accordion.html">A</a><a href="docs/components/tabs.html">T</a>';
    expect(prelineParse.parseIndex(html)).toEqual([
      "docs/components/accordion",
      "docs/components/tabs",
    ]);
  });

  it("reads each example's markup from its hidden textarea", () => {
    const html = [
      '<textarea id="default-accordion-tab-preview-iframe-markup" class="hidden">preview</textarea>',
      '<textarea id="default-accordion-tab-html-markup" class="hidden">',
      "      <!-- Accordion -->",
      '      <div class="hs-accordion-group">',
      "        <p>Tom &amp; Jerry</p>",
      "      </div>",
      "</textarea>",
    ].join("\n");
    expect(prelineParse.parseExamples(html)).toEqual([
      {
        title: "Default accordion",
        code: '<!-- Accordion -->\n<div class="hs-accordion-group">\n  <p>Tom & Jerry</p>\n</div>',
      },
    ]);
  });
});

describe("discovery helpers", () => {
  it("decodes the entities a browser decodes", () => {
    expect(decodeEntities("&lt;a href=&#34;x&#x27;&quot;&gt;&amp;lt;")).toBe(`<a href="x'">&lt;`);
  });

  it("removes the indent every line shares", () => {
    expect(dedent("\n    <div>\n      <p/>\n    </div>\n  ")).toBe("<div>\n  <p/>\n</div>");
  });

  it("finds the tag a query names", () => {
    expect(tagFor("pricing")).toBe("pricing");
    expect(tagFor("Pricing table")).toBe("pricing");
    expect(tagFor("footers")).toBe("footer");
    expect(tagFor("file upload")).toBeUndefined();
  });

  it("maps only tags the template uses", () => {
    const all: string[] = [...TAGS.sections, ...TAGS.screens];
    expect(Object.keys(TAG_SLUGS).filter((t) => !all.includes(t))).toEqual([]);
  });

  it("calls out library hooks, but not ids that share their prefix", () => {
    const code =
      '<div class="hs-accordion" id="hs-basic-heading-one" x-data="{}" @click="open = true">' +
      '<button data-accordion-target="#body" data-dropdown-toggle="menu" onclick="go()"></button></div><script></script>';
    expect(interactionHooks(code).sort()).toEqual(
      ["<script", "@click", "data-dropdown-toggle", "hs-accordion", "onclick=", "x-data"].sort(),
    );
  });

  it("lists palette colours, variants and opacity included", () => {
    expect(paletteClasses('class="bg-white dark:bg-gray-900 text-black/80 bg-primary"')).toEqual([
      "bg-white",
      "dark:bg-gray-900",
      "text-black/80",
    ]);
  });

  it("writes the attribution line and the source document", () => {
    const provider = { id: "hyperui", name: "HyperUI", licence: "MIT" } as any;
    const candidate = {
      provider: "hyperui",
      id: "marketing/faqs",
      title: "FAQs",
      description: "",
      url: "https://hyperui.dev/components/marketing/faqs",
      score: 0,
    };
    expect(attribution(provider, candidate, 2)).toBe(
      "// Adapted from HyperUI marketing/faqs #2 (MIT) https://hyperui.dev/components/marketing/faqs",
    );
    const doc = sourceDocument(
      provider,
      {
        candidate,
        variants: [
          { title: "One", code: "<p>1</p>" },
          { title: "Two", code: '<details class="bg-gray-50" x-data="{}">2</details>' },
        ],
      },
      [2],
      "2026-01-01",
    );
    expect(doc).toContain("Never run it");
    expect(doc).toContain("# HyperUI: marketing/faqs #2 (FAQs)");
    expect(doc).toContain("## 2. Two");
    expect(doc).not.toContain("## 1. One");
    expect(doc).toContain("Interaction hooks to rebuild: `x-data`");
    expect(doc).toContain("Palette classes to map to tokens: 1");
  });
});
