import { existsSync, globSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";
import lock from "../package-lock.json";
import pkg, { scripts } from "../package.json";

const read = (path: string) => readFileSync(path, "utf8");
const skills = ".agents/skills";
const limits: Record<string, number> = {
  "AGENTS.md": 4550,
  "worker/AGENTS.md": 1750,
  "worker/core/views/AGENTS.md": 800,
  "worker/core/components/AGENTS.md": 1700,
  [`${skills}/frugal/SKILL.md`]: 1450,
  [`${skills}/htmx-guidance/SKILL.md`]: 650,
  [`${skills}/htmx-debugging/SKILL.md`]: 650,
  [`${skills}/design/SKILL.md`]: 5400,
  [`${skills}/design-sandbox/SKILL.md`]: 5200,
  [`${skills}/design-review/SKILL.md`]: 2800,
};

it("keeps instruction entry points and the copy path small", () => {
  for (const [file, limit] of Object.entries(limits)) {
    expect(Buffer.byteLength(read(file)), file).toBeLessThanOrEqual(limit);
  }
  const local = read("docs/agents.md").match(/^## Local verification\n[\s\S]*?(?=^## )/m)![0];
  const copy = [
    "AGENTS.md",
    "worker/AGENTS.md",
    "worker/core/views/AGENTS.md",
    `${skills}/frugal/references/setup.md`,
  ];
  expect(Buffer.byteLength(copy.map(read).join("") + local)).toBeLessThan(8000);
});

it("keeps Claude skill adapters pointed at the shared entry points", () => {
  for (const file of globSync(`${skills}/*/SKILL.md`)) {
    expect(realpathSync(file.replace(skills, ".claude/skills"))).toBe(realpathSync(file));
  }
});

it("reads the official htmx skills from the locked package", () => {
  const dir = "node_modules/htmx.org";
  expect(JSON.parse(read(`${dir}/package.json`)).version).toBe(lock.packages[dir].version);
  for (const name of ["htmx-guidance", "htmx-debugging"]) {
    expect(read(`${dir}/dist/skills/${name}.md`)).toContain(`name: ${name}`);
  }
});

function problems(file: string, source: string) {
  const errors: string[] = [];
  const prose = source.replace(/^```[^\n]*\n[\s\S]*?^```/gm, "");
  for (const [, target] of prose.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^\w+:/.test(target)) continue;
    const [name, fragment] = target.split("#");
    const path = name ? join(dirname(file), name) : file;
    if (!existsSync(path)) errors.push(target);
    else if (fragment) {
      const anchors = [...read(path).matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, title]) =>
        title
          .trim()
          .toLowerCase()
          .replace(/[^\p{L}\p{N}_ -]/gu, "")
          .replaceAll(" ", "-"),
      );
      if (!anchors.includes(fragment)) errors.push(target);
    }
  }
  const paths =
    /(?<![\w./-])(?:worker|scripts|docs|tests|examples|kits|\.github|\.agents|\.claude|\.opencode)\/[\w./-]+\.(?:tsx?|md|m?js|css|json|yml|sh)\b/g;
  for (const [path] of prose.matchAll(paths)) if (!existsSync(path)) errors.push(path);
  // Unlinked reference names in the instructions use the shared Frugal directory.
  for (const [name] of prose.matchAll(/(?<![\w./-])[\w-]+\.md\b/g)) {
    if (["PRODUCT.md", "DESIGN.md", "GEMINI.md", "notes.md", "SKILL.md"].includes(name)) continue;
    if (
      ![name, join(dirname(file), name), join(skills, "frugal/references", name)].some((path) =>
        existsSync(path),
      )
    )
      errors.push(name);
  }
  for (const [, command] of source.matchAll(/\bnpm run\s+(?:--silent\s+)?([\w:][\w:-]*)/g)) {
    if (!Object.hasOwn(scripts, command)) errors.push(`npm run ${command}`);
  }
  return errors;
}

it("reports broken paths, headings and npm commands", () => {
  expect(
    problems(
      "AGENTS.md",
      "worker/missing.ts [go](docs/agents.md#no-such-heading) npm run missing:task",
    ),
  ).toEqual(["docs/agents.md#no-such-heading", "worker/missing.ts", "npm run missing:task"]);
});

const { globs } = pkg["markdownlint-cli2"];
it.each(globSync(globs))("checks agent references in %s", (file) => {
  expect(problems(file, read(file))).toEqual([]);
  if (file.endsWith("SKILL.md") || file.endsWith("AGENTS.md")) expect(limits[file]).toBeDefined();
});
