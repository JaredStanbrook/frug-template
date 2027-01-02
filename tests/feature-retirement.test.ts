import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { it, expect } from "vitest";

it.each([false, true])("only retires the Notes table with explicit opt-in (drop=%s)", (drop) => {
  const cwd = mkdtempSync(join(tmpdir(), "retire-"));
  const path = (name: string) => join(cwd, name);
  try {
    execFileSync("git", ["init", "-q"], { cwd });
    execFileSync("git", ["remote", "add", "origin", "https://github.com/fixture/site"], { cwd });
    mkdirSync(path("worker/site"), { recursive: true });
    mkdirSync(path("worker/features/notes"), { recursive: true });
    writeFileSync(
      path("frugal.json"),
      JSON.stringify({ template: "https://github.com/fixture/template" }),
    );
    writeFileSync(path("wrangler.jsonc"), "{}");
    const schema = "worker/features/notes/schema.ts";
    const registry = "worker/site/schema.ts";
    writeFileSync(path(schema), "export const note = 1;");
    writeFileSync(path("worker/features/notes/service.ts"), "export {};");
    writeFileSync(
      path(registry),
      'export * from "../features/notes/schema";\nexport * from "../features/other/schema";',
    );
    execFileSync(
      process.execPath,
      [resolve("scripts/strip-examples.ts"), ...(drop ? ["--drop-notes"] : [])],
      { cwd },
    );
    expect(existsSync(path("worker/features/notes/service.ts"))).toBe(false);
    expect(existsSync(path(schema))).toBe(!drop);
    const result = readFileSync(path(registry), "utf8");
    expect(result.includes("../features/notes/schema")).toBe(!drop);
    expect(result).toContain("../features/other/schema");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
