import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

import {
  KitError,
  addKit,
  doctor,
  listKits,
  registrySource,
  removeKit,
  sync,
  type KitContext,
} from "../scripts/lib/kit";
import { readZip, safeEntryPath, writeZip, type ZipEntry } from "../scripts/lib/zip";

/**
 * `npm run kit` against a throwaway copy of the site's files, with npm and
 * Wrangler replaced by a recorder that can be told to fail. The real commands
 * are exercised by the install job in CI.
 */

const REPO = join(import.meta.dirname, "..");
const FIXTURE = join(import.meta.dirname, "fixtures/kits/example");
const DEV_VARS = '# Copy to .dev.vars\nJWT_SECRET="replace-me"\n';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const full = join(dir, n);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

/** The example kit as a zip, its files under `example/`, optionally altered. */
const packExample = (change?: (manifest: any) => void): Buffer => {
  const entries: ZipEntry[] = walk(FIXTURE).map((f) => ({
    path: `example/${relative(FIXTURE, f)}`,
    data: readFileSync(f),
  }));
  if (change) {
    const kitJson = entries.find((e) => e.path === "example/kit.json")!;
    const manifest = JSON.parse(kitJson.data.toString());
    change(manifest);
    kitJson.data = Buffer.from(JSON.stringify(manifest, null, 2));
  }
  return writeZip(entries);
};

/** Every file under the site with its hash: "nothing changed" means equal. */
const snapshot = (root: string) =>
  Object.fromEntries(
    walk(root).map((f) => [
      relative(root, f),
      createHash("sha1").update(readFileSync(f)).digest("hex"),
    ]),
  );

let root: string;
let calls: string[];
let failOn: string | null;
let answer: string;
let output: string[];
let ctx: KitContext;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "kit-site-"));
  // The template as shipped, whatever this site has installed: its settings,
  // an empty registry, and only the template's first migration.
  for (const f of ["frugal.json", "package.json", "drizzle/0000_init.sql"]) {
    cpSync(join(REPO, f), join(root, f), { recursive: true });
  }
  mkdirSync(join(root, "worker"), { recursive: true });
  mkdirSync(join(root, "examples", "notes-demo"), { recursive: true });
  writeFileSync(join(root, "examples", "notes-demo", "routes.tsx"), "// Notes example");
  writeFileSync(
    join(root, "worker", "notes-example.ts"),
    'import "../examples/notes-demo/routes";',
  );
  writeFileSync(join(root, ".dev.vars.example"), DEV_VARS);
  mkdirSync(join(root, "kits"));
  writeFileSync(join(root, "kits/index.ts"), registrySource([]));
  writeFileSync(join(root, "worker-configuration.d.ts"), "");
  writeFileSync(join(root, "example.zip"), packExample());
  calls = [];
  failOn = null;
  answer = "";
  output = [];
  ctx = {
    root,
    exec: (cmd, args) => {
      const line = [cmd, ...args].join(" ");
      calls.push(line);
      if (failOn && line.includes(failOn)) throw new Error(`${failOn} broke`);
      return "No migrations to apply!";
    },
    log: (line) => output.push(line),
    ask: async () => answer,
  };
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

const read = (f: string) => readFileSync(join(root, f), "utf8");

describe("zip", () => {
  it("round-trips files, deflated and stored", () => {
    const entries = [
      { path: "a/kit.json", data: Buffer.from('{"name":"a"}') },
      { path: "a/big.txt", data: Buffer.from("x".repeat(5000)) },
    ];
    const back = readZip(writeZip(entries));
    expect(back.map((e) => [e.path, e.data.toString()])).toEqual(
      [...entries]
        .sort((a, b) => a.path.localeCompare(b.path))
        .map((e) => [e.path, e.data.toString()]),
    );
  });

  it("is repeatable, so a packed kit has a stable checksum", () => {
    expect(packExample().equals(packExample())).toBe(true);
  });

  it("refuses paths that escape the kit folder, and skips archiver junk", () => {
    expect(() => safeEntryPath("../../etc/passwd")).toThrow(/unsafe path/);
    expect(() => safeEntryPath("/etc/passwd")).toThrow(/unsafe path/);
    expect(() => safeEntryPath("C:\\Windows\\x")).toThrow(/unsafe path/);
    expect(safeEntryPath("__MACOSX/crm/._kit.json")).toBeNull();
    expect(safeEntryPath("crm\\routes\\index.ts")).toBe("crm/routes/index.ts");
  });

  it("refuses a file that is not a zip", async () => {
    writeFileSync(join(root, "bad.zip"), "not a zip at all");
    await expect(addKit(ctx, "bad.zip")).rejects.toThrow(/not a kit zip we can read/);
  });
});

describe("kit add", () => {
  it("changes nothing on a dry run, and says what it would do", async () => {
    const before = snapshot(root);
    await addKit(ctx, "example.zip", { dryRun: true });
    expect(snapshot(root)).toEqual(before);
    expect(calls).toEqual([]);
    expect(output.join("\n")).toMatch(/Would:[\s\S]*Copy 6 files to kits\/example\/[\s\S]*Dry run/);
  });

  it("generates the worker types first when the site has never built", async () => {
    rmSync(join(root, "worker-configuration.d.ts"));
    await addKit(ctx, "example.zip");
    expect(calls).toEqual(["npx wrangler types", "npm run typecheck", "npm run migrate:local"]);
  });

  it("installs: files, registry, settings, compile check, migration and lock", async () => {
    await addKit(ctx, "example.zip");
    expect(existsSync(join(root, "kits/example/routes/index.tsx"))).toBe(true);
    expect(read("kits/index.ts")).toBe(registrySource(["example"]));
    expect(read(".dev.vars.example")).toMatch(/# --- kit: example[\s\S]*EXAMPLE_TOKEN=""/);
    expect(calls).toEqual(["npm run typecheck", "npm run migrate:local"]);
    const lock = JSON.parse(read("kits.lock.json"));
    expect(lock.kits.example).toMatchObject({ version: "1.0.0", source: "example.zip" });
    expect(lock.kits.example.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(output.join("\n")).toMatch(
      /Installed example 1\.0\.0[\s\S]*EXAMPLE_TOKEN[\s\S]*\/example/,
    );
  });

  it("removes the Notes example from the installed copy", async () => {
    await addKit(ctx, "example.zip");
    expect(existsSync(join(root, "examples", "notes-demo"))).toBe(false);
    expect(readFileSync(join(root, "worker", "notes-example.ts"), "utf8")).toContain(
      "enabled: false",
    );
  });

  it("refuses a second copy of an installed kit", async () => {
    await addKit(ctx, "example.zip");
    await expect(addKit(ctx, "example.zip")).rejects.toThrow(
      /already installed \(version 1\.0\.0\)/,
    );
  });

  it.each<[string, () => void, RegExp]>([
    [
      "a template version outside the kit's range",
      () => writeFileSync(join(root, "frugal.json"), '{"version":"3.3.0"}'),
      /needs template version >=3\.4\.0 <5\.0\.0; this site is on 3\.3\.0/,
    ],
    [
      "a table the site already has",
      () =>
        writeFileSync(join(root, "drizzle/9999_x.sql"), "CREATE TABLE `example_item` (id text);"),
      /already has a table named example_item/,
    ],
    [
      "a package version the site cannot share",
      () => {
        writeFileSync(
          join(root, "example.zip"),
          packExample((m) => (m.dependencies = { hono: "^99.0.0" })),
        );
      },
      /needs hono@\^99\.0\.0, but the site uses hono@/,
    ],
    [
      "an invalid manifest",
      () =>
        writeFileSync(
          join(root, "example.zip"),
          packExample((m) => (m.routePrefix = "/x")),
        ),
      /"routePrefix" must be "\/example"/,
    ],
  ])("refuses %s, changing nothing", async (_, setup, message) => {
    setup();
    const before = snapshot(root);
    await expect(addKit(ctx, "example.zip")).rejects.toThrow(message);
    expect(snapshot(root)).toEqual(before);
    expect(calls).toEqual([]);
  });

  it("adds new packages through a lockfile-only install, then npm ci", async () => {
    writeFileSync(
      join(root, "example.zip"),
      packExample((m) => (m.dependencies = { "left-pad": "^1.3.0" })),
    );
    await addKit(ctx, "example.zip");
    expect(JSON.parse(read("package.json")).dependencies["left-pad"]).toBe("^1.3.0");
    expect(calls.slice(0, 2)).toEqual([
      "npm install --package-lock-only --no-audit --no-fund",
      "npm ci --no-audit --no-fund",
    ]);
    expect(JSON.parse(read("kits.lock.json")).kits.example.addedDependencies).toEqual({
      "left-pad": "^1.3.0",
    });
  });

  it.each(["typecheck", "migrate:local", "npm ci"])(
    "puts every file back when %s fails",
    async (step) => {
      if (step === "npm ci") {
        writeFileSync(
          join(root, "example.zip"),
          packExample((m) => (m.dependencies = { "left-pad": "^1.3.0" })),
        );
      }
      const before = snapshot(root);
      failOn = step;
      await expect(addKit(ctx, "example.zip")).rejects.toThrow(new RegExp(`${step} broke`));
      failOn = null;
      expect(snapshot(root)).toEqual(before);
      expect(output.join("\n")).toMatch(/back as it was/);
      // Packages changed: the restored lockfile is reinstalled.
      if (step === "npm ci") expect(calls.at(-1)).toBe("npm ci");
    },
  );

  it("leaves a clean seam for licence-key installs", async () => {
    await expect(addKit(ctx, "crm", { key: "abc" })).rejects.toThrow(/not available yet/);
  });
});

describe("kit remove", () => {
  beforeEach(async () => {
    await addKit(ctx, "example.zip");
    calls = [];
  });

  it("keeps the data by default, and undoes everything else add did", async () => {
    await removeKit(ctx, "example");
    expect(existsSync(join(root, "kits/example"))).toBe(false);
    expect(existsSync(join(root, "kits/_retired/example/schema/example.schema.ts"))).toBe(true);
    expect(read("kits/index.ts")).toBe(registrySource([]));
    expect(read(".dev.vars.example")).toBe(DEV_VARS);
    expect(JSON.parse(read("kits.lock.json")).kits).toEqual({});
    expect(calls).toEqual(["npm run typecheck"]);
  });

  it("reinstalls over kept data, clearing the retired copy", async () => {
    await removeKit(ctx, "example");
    await addKit(ctx, "example.zip");
    expect(existsSync(join(root, "kits/_retired"))).toBe(false);
  });

  it("drops data only once the kit's name is typed", async () => {
    answer = "yes";
    const before = snapshot(root);
    await expect(removeKit(ctx, "example", { dropData: true })).rejects.toThrow(/Not confirmed/);
    expect(snapshot(root)).toEqual(before);

    answer = "example";
    await removeKit(ctx, "example", { dropData: true });
    expect(existsSync(join(root, "kits/_retired"))).toBe(false);
    expect(calls).toEqual(["npm run typecheck", "npm run migrate:local"]);
    expect(output.join("\n")).toMatch(/next deploy/);
  });

  it("removes the packages the kit added, and only those", async () => {
    await removeKit(ctx, "example"); // reset
    writeFileSync(
      join(root, "example.zip"),
      packExample((m) => (m.dependencies = { "left-pad": "^1.3.0" })),
    );
    await addKit(ctx, "example.zip");
    calls = [];
    await removeKit(ctx, "example");
    const deps = JSON.parse(read("package.json")).dependencies;
    expect(deps["left-pad"]).toBeUndefined();
    expect(deps.hono).toBeDefined();
    expect(calls).toContain("npm ci --no-audit --no-fund");
  });

  it("puts everything back if the site no longer compiles without the kit", async () => {
    const before = snapshot(root);
    failOn = "typecheck";
    await expect(removeKit(ctx, "example")).rejects.toThrow(/still import from the kit/);
    expect(snapshot(root)).toEqual(before);
  });

  it("names the installed kits when asked to remove an unknown one", async () => {
    await expect(removeKit(ctx, "crm")).rejects.toThrow(
      /"crm" is not installed\. Installed: example\./,
    );
  });
});

describe("kit list, doctor and sync", () => {
  it("lists installed kits with their compatibility", async () => {
    listKits(ctx);
    expect(output.at(-1)).toMatch(/No starter kits installed/);
    await addKit(ctx, "example.zip");
    output = [];
    listKits(ctx);
    expect(output[0]).toMatch(
      /^✓ example 1\.0\.0 {2}installed \d{4}-\d\d-\d\d {2}works with template/,
    );
  });

  it("finds a stale registry, a missing setting and a hand-copied kit", async () => {
    expect(doctor(ctx)).toEqual([]);
    await addKit(ctx, "example.zip");
    writeFileSync(join(root, "kits/index.ts"), registrySource([]));
    rmSync(join(root, "kits.lock.json"));
    const problems = doctor(ctx).join("\n");
    expect(problems).toMatch(/kits\/index\.ts does not match[\s\S]*npm run kit sync/);
    expect(problems).toMatch(/example is in kits\/ but was not installed with npm run kit/);
    expect(problems).toMatch(/EXAMPLE_TOKEN is not set in \.dev\.vars/);

    sync(ctx);
    expect(read("kits/index.ts")).toBe(registrySource(["example"]));
  });

  it("finds unapplied migrations", async () => {
    await addKit(ctx, "example.zip");
    writeFileSync(join(root, ".dev.vars"), 'EXAMPLE_TOKEN="x"\n');
    writeFileSync(join(root, "example.zip"), "");
    ctx.exec = () => "Migrations to be applied: 0007_x.sql";
    expect(doctor(ctx)).toEqual([
      "The local database has migrations waiting. Run: npm run migrate:local",
    ]);
  });

  // Only meaningful in the template itself; a site's registry lists its kits.
  const shipped = readFileSync(join(REPO, "kits/index.ts"), "utf8");
  it.runIf(!shipped.includes("import kit_"))(
    "generates the empty registry the template ships",
    () => {
      expect(shipped).toBe(registrySource([]));
    },
  );

  it("reports a missing zip as a KitError, not a crash", async () => {
    await expect(addKit(ctx, "nope.zip")).rejects.toBeInstanceOf(KitError);
  });
});
