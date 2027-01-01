import { spawnSync } from "node:child_process";
import { existsSync, globSync, lstatSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { checkout } from "./lib/checkout.ts";
import { examplePaths, stripBlocks, withoutNoteSchema } from "./lib/examples.ts";

const { values } = parseArgs({
  options: {
    check: { type: "boolean" },
    "dry-run": { type: "boolean" },
    "drop-notes": { type: "boolean" },
  },
});
const read = (path: string) => readFileSync(path, "utf8");
const origin = spawnSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" });
const mode = checkout(
  origin.stdout || "",
  JSON.parse(read("frugal.json")).template,
  read("wrangler.jsonc"),
);
if (mode !== "site" && mode !== "setup") {
  throw new Error(`Refusing to strip examples. Check the site origin (${mode}).`);
}

const schema = "worker/features/notes/schema.ts";
const remove = examplePaths.filter((path) => existsSync(path));
if (existsSync(schema)) {
  if (values["drop-notes"]) remove.push(schema);
  else console.log(`${schema}:1: allowed leftover (keeping note data)`);
}
const updates = new Map<string, string>();
for (const path of globSync([
  "*.{ts,tsx,js,mjs,json,jsonc,css}",
  "{worker,scripts,tests,examples,kits}/**/*.{ts,tsx,js,mjs,jsonc,css}",
])) {
  if (!lstatSync(path).isFile()) continue;
  const before = read(path);
  const lines: number[] = [];
  let after = stripBlocks(before, path, lines);
  if (values["drop-notes"] && path === "worker/site/schema.ts") {
    after = withoutNoteSchema(after);
    if (after !== before) updates.set(path, after);
  }
  if (lines.length) updates.set(path, after);
  for (const line of lines) console.log(`${path}:${line}: example block`);
}
for (const path of remove) console.log(`${path}:1: example path`);
if (values.check) {
  if (remove.length || updates.size) process.exitCode = 1;
} else if (!values["dry-run"]) {
  for (const [path, content] of updates) writeFileSync(path, content);
  for (const path of remove) rmSync(path, { recursive: true });
  if (remove.includes(schema)) console.log("Run npm run gen and verify only note is dropped.");
}
