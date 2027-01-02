/**
 * Track and apply updates from the Frugal template.
 *
 * `frugal.json` records which template release this repo is built from. The
 * template tags each release `v<version>`; this script fetches those tags
 * under `refs/tags/frugal/*`, so they never clash with the site's own tags,
 * and replays the template's changes between two releases onto this repo.
 *
 *   npm run template                    what has changed since this repo's version
 *   npm run template -- upgrade         apply every release up to the latest
 *   npm run template -- upgrade 0.3.0   apply releases up to 0.3.0 only
 *   npm run template -- pin 0.2.0       record a version worked out by hand
 *   npm run template -- guess           help work out the version of an
 *                                       unversioned site (see below)
 *
 * A site with no `frugal.json` predates versioning. Which release it matches
 * has to be worked out by hand, because it may carry any mix of template
 * changes copied over manually. `guess` lists how far the repo is from each
 * release as a starting point; compare against the CHANGELOG, then `pin` the
 * release whose changes it fully has.
 *
 * What an upgrade does not touch:
 *   - drizzle/: migration numbers are per repo, so a template migration would
 *     collide with the site's own. The schema files in worker/core/schema/ are
 *     patched instead, and `npm run gen` writes this repo's migration for them.
 *     A data step hand-added to a template migration is not schema, so the
 *     template's new migrations are listed for copying it over.
 *   - CHANGELOG.md and frugal.json: the site's own. The template's changelog
 *     is printed instead, and frugal.json is set to the new version.
 *   - design/brand.md: the site's own brand. The template's is its own site's.
 *   - kits/: the site's installed kits. Only kits/index.ts, the registry, is
 *     brought over, and only when the site has none yet (an upgrade across
 *     3.4.0, which introduced it): the template's is the empty one.
 * Merge release trees in memory so rename and deletion conflicts never
 * partially update the site or advance its pin.
 */

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { stripBlocks, withoutNoteSchema } from "./lib/examples.ts";

const FILE = "frugal.json";
const DEFAULT_TEMPLATE = "https://github.com/JaredStanbrook/frug-template";
const [command = "status", arg, flag, directory, ...extra] = process.argv.slice(2);
if (
  arg === "--from" ||
  (flag !== undefined && (command !== "upgrade" || flag !== "--from" || !directory || extra.length))
) {
  console.error("Usage: npm run template -- upgrade <version> --from <local checkout>");
  process.exit(1);
}
const local = directory && resolve(directory);
const TAG_PREFIX = local ? "refs/frugal-local/v" : "refs/tags/frugal/v";
const NOT_PATCHED = ["drizzle", "CHANGELOG.md", FILE, "design/brand.md", "kits"];

type TemplateRecord = { "//"?: string; template: string; version: string };

/** Raw output: a patch's last line can be a lone space, which trimming would break. */
const gitRaw = (args: string[], input?: string, env = process.env) =>
  execFileSync("git", args, { encoding: "utf8", input, env, maxBuffer: 1 << 28 });
const git = (args: string[], input?: string) => gitRaw(args, input).trim();

const tryGit = (args: string[]) => {
  try {
    return git(args);
  } catch {
    return null;
  }
};

const die = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const readRecord = (): TemplateRecord | null =>
  existsSync(FILE) ? (JSON.parse(readFileSync(FILE, "utf8")) as TemplateRecord) : null;

const writeRecord = (record: TemplateRecord) =>
  writeFileSync(FILE, JSON.stringify(record, null, 2) + "\n");

const parse = (v: string) => v.replace(/^v/, "").split(".").map(Number);
const compare = (a: string, b: string) => {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
};
const isVersion = (v: string) => /^\d+\.\d+\.\d+$/.test(v);

/** Fetch the template's release tags and return their versions, oldest first. */
const fetchReleases = (template: string) => {
  const url =
    local ||
    (/^https?:/.test(template) && !template.endsWith(".git") ? `${template}.git` : template);
  // Cached tags from another checkout or a withdrawn release are not candidates.
  const advertised = tryGit(["ls-remote", "--tags", "--refs", "--", url, "refs/tags/v*"]);
  if (
    advertised === null ||
    tryGit(["fetch", "--quiet", "--no-tags", "--", url, `+refs/tags/v*:${TAG_PREFIX}*`]) === null
  ) {
    return die(`Could not fetch the template's releases from ${url}.`);
  }
  return advertised
    .split("\n")
    .map((line) => line.split("refs/tags/v")[1] ?? "")
    .filter(isVersion)
    .sort(compare);
};

const tag = (version: string) => `${TAG_PREFIX}${version}`;

/** The template CHANGELOG sections after `from`, up to and including `to`. */
const changelogBetween = (from: string, to: string) => {
  const text = tryGit(["show", `${tag(to)}:CHANGELOG.md`]) ?? "";
  return text
    .split(/^(?=## \[)/m)
    .filter((section) => {
      const v = section.match(/^## \[(\d+\.\d+\.\d+)\]/)?.[1];
      return v && compare(v, from) > 0 && compare(v, to) <= 0;
    })
    .join("")
    .trim();
};

const noRecord = () =>
  die(
    [
      `No ${FILE}: this repo predates template versioning, so which release it`,
      "is built from has to be worked out by hand before it can be upgraded.",
      "",
      "  1. npm run template -- guess        how far the repo is from each release",
      "  2. Compare with the template's CHANGELOG.md to find the newest release",
      "     whose changes this repo already has in full.",
      "  3. npm run template -- pin <version>",
      "",
      "Until then, treat every template change as a manual port.",
    ].join("\n"),
  );

const status = (record: TemplateRecord) => {
  const releases = fetchReleases(record.template);
  const latest = releases.at(-1);
  console.log(`This repo: template ${record.version}. Latest release: ${latest ?? "none"}.`);
  if (!latest || compare(latest, record.version) <= 0) return console.log("Up to date.");
  const pending = releases.filter((v) => compare(v, record.version) > 0);
  console.log(`Not yet applied: ${pending.join(", ")}. Run: npm run template -- upgrade\n`);
  console.log(changelogBetween(record.version, latest));
};

// Read newly listed demo paths as data, without executing incoming code.
const incomingExamples = (ref: string): string[] => {
  if (!git(["ls-tree", ref, "--", "scripts/lib/examples.ts"])) return [];
  const source = gitRaw(["show", `${ref}:scripts/lib/examples.ts`]);
  const list = source.match(/export const examplePaths[^=]*=\s*(\[[^\]]*\])/);
  if (!list) return die("Review the target release's example paths before upgrading.");
  return JSON.parse(list[1].replace(/,\s*\]$/, "]"));
};

// Diff two stripped trees so three-way merges also use a demo-free base.
const strippedTree = (ref: string, droppedNotes: boolean) => {
  const dir = mkdtempSync(join(tmpdir(), "frugal-index-"));
  const env = { ...process.env, GIT_INDEX_FILE: join(dir, "index") };
  const index = (args: string[]) => gitRaw(args, undefined, env).trim();
  try {
    index(["read-tree", ref]);
    const paths = incomingExamples(ref);
    if (droppedNotes) {
      paths.push("worker/schema/note.schema.ts", "worker/features/notes/schema.ts");
      const registry = "worker/site/schema.ts";
      if (index(["ls-files", "--", registry])) {
        const source = gitRaw(["show", ref + ":" + registry]);
        const blob = git(["hash-object", "-w", "--stdin"], withoutNoteSchema(source));
        index(["update-index", "--cacheinfo", "100644", blob, registry]);
      }
    }
    if (paths.length)
      index(["--literal-pathspecs", "rm", "--cached", "-qr", "--ignore-unmatch", "--", ...paths]);
    const files = spawnSync("git", ["grep", "--cached", "-lz", "-F", "frugal:example:"], {
      env,
      encoding: "utf8",
    });
    if (files.status === 1) return index(["write-tree"]);
    if (files.status !== 0) throw files.error ?? new Error(files.stderr);
    for (const path of files.stdout.split("\0").filter(Boolean)) {
      const source = gitRaw(["show", `${ref}:${path}`]);
      const stripped = stripBlocks(source, path);
      if (stripped === source) continue;
      const mode = index(["ls-files", "-s", "--", path]).split(" ")[0];
      const blob = git(["hash-object", "-w", "--stdin"], stripped);
      index(["update-index", "--cacheinfo", mode, blob, path]);
    }
    return index(["write-tree"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const upgrade = (record: TemplateRecord, target?: string) => {
  if (git(["status", "--porcelain"])) die("Commit or stash your changes first.");

  const releases = fetchReleases(record.template);
  const to = target ?? releases.at(-1);
  if (!to || !releases.includes(to)) die(`No template release ${to ?? ""}. Have: ${releases}`);
  if (!releases.includes(record.version)) {
    die(`This repo's version ${record.version} is not a template release. Pin a real one.`);
  }
  if (compare(to!, record.version) <= 0) return console.log(`Already on ${record.version}.`);

  if (compare(to!, "9.0.0") >= 0) {
    const entry = existsSync("worker/index.ts") ? readFileSync("worker/index.ts", "utf8") : "";
    if (
      !/^import routes from ["']\.\/core\/app["'];?$/m.test(entry) ||
      !/^worker\.route\(["']\/["'], routes\);?$/m.test(entry)
    )
      die(
        "Mount worker/core/app in worker/index.ts before upgrading. See docs/upgrade-9.md in Frugal.",
      );
  }

  const tags = [tag(record.version), tag(to!)];
  const commit = git(["rev-parse", tags[1] + "^{commit}"]);
  console.log(`Target v${to} at ${commit}`);
  if (local) {
    console.log(`Local rehearsal from ${local}. Only tagged content will be applied.`);
    if (
      git(["-C", local, "rev-parse", "HEAD"]) !== commit ||
      git(["-C", local, "status", "--porcelain"])
    ) {
      console.log("Local checkout differs from the tag. Review unpublished changes separately.");
    }
  }
  const paths = incomingExamples(tags[0]);
  const stripped = paths.length > 0 && !paths.some((path) => existsSync(path));
  const droppedNotes =
    !existsSync("worker/schema/note.schema.ts") && !existsSync("worker/features/notes/schema.ts");
  const range = stripped ? tags.map((ref) => strippedTree(ref, droppedNotes)) : tags;
  const registry = "kits/index.ts";
  const addedRegistry = !existsSync(registry) && Boolean(git(["ls-tree", tags[1], "--", registry]));

  // Replay only eligible template changes on a private index. Use a common
  // parent even when the site has no Git ancestry in common with the template.
  const dir = mkdtempSync(join(tmpdir(), "frugal-merge-"));
  const env = { ...process.env, GIT_INDEX_FILE: join(dir, "index") };
  const base = git([
    "commit-tree",
    git(["rev-parse", range[0] + "^{tree}"]),
    "-m",
    "Template base",
  ]);
  const site = git(["commit-tree", "HEAD^{tree}", "-p", base, "-m", "Site"]);
  const patch = gitRaw([
    "diff",
    "--binary",
    "--no-renames",
    ...range,
    "--",
    ".",
    // A site may have retired Notes without removing the other examples.
    ...(!stripped &&
    droppedNotes &&
    !existsSync("worker/features/notes") &&
    git(["ls-tree", tags[0], "--", "worker/features/notes/schema.ts"])
      ? [":(exclude)worker/features/notes"]
      : []),
    ...NOT_PATCHED.map((p) => ":(exclude)" + p),
  ]);
  try {
    gitRaw(["read-tree", base], undefined, env);
    if (patch) gitRaw(["apply", "--cached", "--whitespace=nowarn"], patch, env);
    const incoming = git([
      "commit-tree",
      gitRaw(["write-tree"], undefined, env).trim(),
      "-p",
      base,
      "-m",
      "Template target",
    ]);
    const merge = spawnSync(
      "git",
      ["-c", "merge.renames=true", "merge-tree", "--write-tree", "--name-only", site, incoming],
      { encoding: "utf8" },
    );
    const [tree, ...details] = merge.stdout.split("\n");
    if (merge.status !== 0)
      throw new Error(
        ["Upgrade stopped. Resolve these paths before retrying:", ...details, merge.stderr].join(
          "\n",
        ),
      );
    // Include the pin and any first registry in the same all-or-nothing patch.
    gitRaw(["read-tree", tree], undefined, env);
    if (addedRegistry) {
      const blob = git(["rev-parse", tags[1] + ":" + registry]);
      gitRaw(["update-index", "--add", "--cacheinfo", "100644", blob, registry], undefined, env);
    }
    const pin = git(
      ["hash-object", "-w", "--stdin"],
      JSON.stringify({ ...record, version: to }, null, 2) + "\n",
    );
    gitRaw(["update-index", "--add", "--cacheinfo", "100644", pin, FILE], undefined, env);
    const result = gitRaw(["write-tree"], undefined, env).trim();
    const drift = git(["diff", "--name-only", range[1], result, "--", "worker/core"]);
    console.log(
      drift ? `Review core differences before shipping:\n${drift}` : "Core matches target release.",
    );
    const changes = gitRaw(["diff", "--binary", "--find-renames", "HEAD", result]);
    if (changes) gitRaw(["apply", "--index", "--whitespace=nowarn"], changes);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  console.log(`Applied template ${record.version} -> ${to}.\n`);
  console.log(changelogBetween(record.version, to!));
  console.log("");
  if (addedRegistry) console.log(`Added ${registry}, the starter kit registry (empty).`);
  if (
    git([
      "diff",
      "--name-only",
      ...range,
      "--",
      "worker/**/schema*.ts",
      "worker/**/schema/*.ts",
      "worker/core/schema/*.ts",
    ])
  ) {
    console.log("The schema changed: run `npm run gen` to write this repo's migration.");
  }
  // `npm run gen` only writes structure. A template migration can also carry a
  // hand-added data step (a backfill, a fix-up), which has to be copied over.
  const migrations = git([
    "diff",
    "--name-only",
    "--diff-filter=A",
    ...range,
    "--",
    "drizzle/*.sql",
  ])
    .split("\n")
    .filter(Boolean);
  if (migrations.length) {
    console.log("Template migrations in this range. Copy any hand-added data step (UPDATE,");
    console.log("INSERT, DELETE) into the migration `npm run gen` writes here:");
    for (const m of migrations) console.log(`  git show ${tag(to!)}:${m}`);
  }
  console.log("Then: npm run build && npm test, and commit.");
};

/** For an unversioned repo: changed-line counts against each release. */
const guess = (template: string) => {
  const releases = fetchReleases(template);
  if (!releases.length) die("The template has no releases yet.");
  console.log("Lines differing from each release (worker/ scripts/ only, smaller = closer):");
  for (const v of releases) {
    const stat = git(["diff", "--shortstat", tag(v), "HEAD", "--", "worker", "scripts"]);
    console.log(`  ${v.padEnd(10)} ${stat || "identical"}`);
  }
  console.log("\nA site's own features add lines to every row. Read the CHANGELOG, then pin.");
};

const record = readRecord();

if (command === "pin") {
  if (!arg || !isVersion(arg)) die("Usage: npm run template -- pin <version>, e.g. 0.2.0");
  const releases = fetchReleases(record?.template ?? DEFAULT_TEMPLATE);
  if (!releases.includes(arg!)) die(`No template release ${arg}. Have: ${releases.join(", ")}`);
  writeRecord({
    "//": "The Frugal template version this repo is built from. Change it only through `npm run template -- upgrade`.",
    template: record?.template ?? DEFAULT_TEMPLATE,
    version: arg!,
  });
  console.log(`Recorded template ${arg} in ${FILE}. Commit it.`);
} else if (command === "guess") {
  guess(record?.template ?? DEFAULT_TEMPLATE);
} else if (!record) {
  noRecord();
} else if (command === "status") {
  status(record);
} else if (command === "upgrade") {
  upgrade(record, arg);
} else {
  die(`Unknown command ${command}. Use status, upgrade [version], pin <version> or guess.`);
}
