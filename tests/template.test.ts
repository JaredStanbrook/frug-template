import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { it, expect } from "vitest";

it("upgrades shared code without restoring examples or conflicting on removed blocks", () => {
  const cwd = mkdtempSync(join(tmpdir(), "frugal-upgrade-"));
  const git = (...args: string[]) => execFileSync("git", args, { cwd });
  const app = join(cwd, "app.ts");
  const marker = "// frugal:example:";
  const release = (v: number) => {
    writeFileSync(app, `${marker}start\ndemo(${v});\n${marker}end\nshared(${v});\n`);
    mkdirSync(join(cwd, "examples"), { recursive: true });
    writeFileSync(join(cwd, "examples", `${v}.ts`), "demo();");
    mkdirSync(join(cwd, "scripts/lib"), { recursive: true });
    writeFileSync(
      join(cwd, "scripts/lib/examples.ts"),
      'export const examplePaths = ["examples", "new-demo.ts", ];',
    );
    if (v === 2) writeFileSync(join(cwd, "new-demo.ts"), "demo();");
    git("add", ".");
    git("commit", "-qm", "Release");
    git("tag", `v${v}.0.0`);
  };
  try {
    git("init", "-q");
    git("config", "core.fsmonitor", "false");
    git("config", "commit.gpgsign", "false");
    git("config", "tag.gpgsign", "false");
    git("config", "user.name", "Test");
    git("config", "user.email", "test@example.com");
    mkdirSync(join(cwd, "kits"));
    writeFileSync(join(cwd, "kits/index.ts"), "");
    writeFileSync(join(cwd, "CHANGELOG.md"), "");
    release(1);
    release(2);
    git("checkout", "-q", "v1.0.0");
    git("rm", "-qr", "examples");
    writeFileSync(app, "shared(1);\n");
    writeFileSync(join(cwd, "frugal.json"), JSON.stringify({ template: cwd, version: "1.0.0" }));
    git("add", ".");
    git("commit", "-qm", "Site");
    execFileSync(process.execPath, [resolve("scripts/template.ts"), "upgrade"], { cwd });
    expect(readFileSync(app, "utf8")).toBe("shared(2);\n");
    expect(existsSync(join(cwd, "new-demo.ts"))).toBe(false);
    expect(existsSync(join(cwd, "examples"))).toBe(false);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
