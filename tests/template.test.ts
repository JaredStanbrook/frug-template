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

it("carries site behaviour through a rename and refuses a later edited deletion", () => {
  const cwd = mkdtempSync(join(tmpdir(), "frugal-move-"));
  const git = (...args: string[]) => execFileSync("git", args, { cwd });
  const upgrade = (version: string) =>
    execFileSync(process.execPath, [resolve("scripts/template.ts"), "upgrade", version], {
      cwd,
      stdio: "pipe",
    });
  try {
    git("init", "-q");
    for (const [key, value] of Object.entries({
      "core.fsmonitor": "false",
      "commit.gpgsign": "false",
      "tag.gpgsign": "false",
      "user.name": "Test",
      "user.email": "test@example.com",
    }))
      git("config", key, value);
    writeFileSync(join(cwd, "CHANGELOG.md"), "");
    writeFileSync(join(cwd, "old.js"), "console.log('template');\n");
    git("add", ".");
    git("commit", "-qm", "base");
    git("tag", "v1.0.0");
    git("mv", "old.js", "new.js");
    git("commit", "-qm", "move");
    git("tag", "v2.0.0");
    git("rm", "new.js");
    git("commit", "-qm", "delete");
    git("tag", "v3.0.0");
    git("checkout", "-q", "v1.0.0");
    writeFileSync(join(cwd, "old.js"), "console.log('site');\n");
    writeFileSync(join(cwd, "frugal.json"), JSON.stringify({ template: cwd, version: "1.0.0" }));
    git("add", ".");
    git("commit", "-qm", "customise");
    upgrade("2.0.0");
    expect(execFileSync(process.execPath, ["new.js"], { cwd, encoding: "utf8" })).toBe("site\n");
    git("commit", "-qm", "upgrade");
    expect(() => upgrade("3.0.0")).toThrow(/new.js/);
    expect(JSON.parse(readFileSync(join(cwd, "frugal.json"), "utf8")).version).toBe("2.0.0");
    expect(git("status", "--porcelain").toString()).toBe("");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

it("rehearses only tagged releases, reports drift and preserves the source URL", () => {
  const root = mkdtempSync(join(tmpdir(), "frugal-source-"));
  const source = join(root, "source");
  const site = join(root, "site");
  const remote = join(root, "remote.git");
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const run = (cwd: string, ...args: string[]) =>
    execFileSync(process.execPath, [resolve("scripts/template.ts"), "upgrade", "2.0.0", ...args], {
      cwd,
      encoding: "utf8",
      stdio: "pipe",
    });
  try {
    mkdirSync(join(source, "worker/core"), { recursive: true });
    git(source, "init", "-q");
    git(source, "config", "core.fsmonitor", "false");
    for (const [key, value] of Object.entries({
      "commit.gpgsign": "false",
      "tag.gpgsign": "false",
      "user.name": "Test",
      "user.email": "test@example.com",
    }))
      git(source, "config", key, value);
    const release = (v: number) => {
      mkdirSync(join(source, "worker/features/notes"), { recursive: true });
      writeFileSync(join(source, "worker/features/notes/schema.ts"), String(v));
      writeFileSync(join(source, "worker/core/shared.ts"), String(v));
      git(source, "add", ".");
      git(source, "commit", "-qm", "release");
      git(source, "tag", "v" + v + ".0.0");
    };
    writeFileSync(
      join(source, "frugal.json"),
      JSON.stringify({ template: remote, version: "1.0.0" }),
    );
    release(1);
    git(root, "clone", "-q", "-c", "core.fsmonitor=false", source, site);
    release(2);
    git(root, "clone", "--bare", "-q", source, remote);
    const target = git(source, "rev-parse", "HEAD");
    writeFileSync(join(source, "worker/core/shared.ts"), "unpublished");
    git(site, "config", "user.name", "Test");
    git(site, "config", "user.email", "test@example.com");
    git(site, "config", "commit.gpgsign", "false");
    git(site, "rm", "-qr", "worker/features/notes");
    git(site, "commit", "-qm", "Retire Notes independently");
    const output = run(site, "--from", source);
    expect(existsSync(join(site, "worker/features/notes/schema.ts"))).toBe(false);
    expect(output).toContain(target);
    expect(output).toContain("unpublished");
    expect(output).toContain("Core matches");
    expect(readFileSync(join(site, "worker/core/shared.ts"), "utf8")).toBe("2");
    expect(JSON.parse(readFileSync(join(site, "frugal.json"), "utf8")).template).toBe(remote);
    const tree = git(site, "write-tree");
    git(site, "reset", "--hard", "-q", "HEAD");
    expect(run(site)).toContain("Core matches");
    expect(git(site, "write-tree")).toBe(tree);
    git(site, "reset", "--hard", "-q", "HEAD");
    writeFileSync(join(site, "worker/core/custom.ts"), "site");
    git(site, "add", ".");
    git(site, "commit", "-qm", "site");
    expect(run(site, "--from", source)).toContain("worker/core/custom.ts");
    git(site, "reset", "--hard", "-q", "HEAD");
    git(source, "tag", "-d", "v2.0.0");
    expect(() => run(site, "--from", source)).toThrow(/No template release/);
    expect(git(site, "status", "--porcelain")).toBe("");
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  }
}, 20000);

it("refuses a parallel router before advancing the pin", () => {
  const cwd = mkdtempSync(join(tmpdir(), "router-upgrade-"));
  const git = (...args: string[]) => execFileSync("git", args, { cwd });
  try {
    git("init", "-q");
    for (const [key, value] of Object.entries({
      "user.name": "Test",
      "user.email": "test@example.com",
      "commit.gpgsign": "false",
      "tag.gpgsign": "false",
      "core.fsmonitor": "false",
    }))
      git("config", key, value);
    mkdirSync(join(cwd, "worker"));
    writeFileSync(
      join(cwd, "worker/index.ts"),
      'import routes from "./site/app";\nworker.route("/", routes);',
    );
    const pin = JSON.stringify({ template: cwd, version: "8.2.0" });
    writeFileSync(join(cwd, "frugal.json"), pin);
    git("add", ".");
    git("commit", "-qm", "Site");
    git("tag", "v8.2.0");
    git("tag", "v9.0.0");
    expect(() =>
      execFileSync(process.execPath, [resolve("scripts/template.ts"), "upgrade"], {
        cwd,
        stdio: "pipe",
      }),
    ).toThrow(/worker\/core\/app/);
    expect(readFileSync(join(cwd, "frugal.json"), "utf8")).toBe(pin);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
