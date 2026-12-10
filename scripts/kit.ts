/**
 * Install and manage starter kits.
 *
 *   npm run kit add ./frug-kit-crm-1.0.0.zip [--dry-run]
 *   npm run kit remove crm [--drop-data]
 *   npm run kit list
 *   npm run kit doctor
 *   npm run kit sync          rebuild kits/index.ts from the folders in kits/
 *
 * The work is in scripts/lib/kit.ts; this file only reads the command line.
 * See docs/kits.md.
 */
import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

import { KitError, addKit, doctor, listKits, removeKit, sync, type KitContext } from "./lib/kit.ts";

const USAGE = `Usage:
  npm run kit add <file.zip> [--dry-run]   install a starter kit
  npm run kit remove <name> [--drop-data]  uninstall one (keeps its data unless --drop-data)
  npm run kit list                         show installed kits
  npm run kit doctor                       check installed kits for problems
  npm run kit sync                         rebuild kits/index.ts`;

const ctx: KitContext = {
  root: process.cwd(),
  // Windows needs a shell to find npm.cmd and npx.cmd. Captured output is
  // shown only when the command fails, as the last lines of what it printed.
  exec: (cmd, args, opts) => {
    try {
      return (
        execFileSync(cmd, args, {
          cwd: process.cwd(),
          encoding: "utf8",
          stdio: opts?.capture ? ["ignore", "pipe", "pipe"] : "inherit",
          shell: process.platform === "win32",
        }) ?? ""
      );
    } catch (error) {
      const { stdout = "", stderr = "" } = error as { stdout?: string; stderr?: string };
      const tail = `${stdout}${stderr}`.trim().split("\n").slice(-25).join("\n    ");
      throw new Error(`\`${cmd} ${args.join(" ")}\` failed${tail ? `:\n    ${tail}` : ""}`);
    }
  },
  log: (line) => console.log(line),
  ask: async (question) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      return await rl.question(question);
    } finally {
      rl.close();
    }
  },
};

const argv = process.argv.slice(2);
// `npm run kit add x.zip --dry-run` without a `--` hands --dry-run to npm,
// not to us; npm then sets npm_config_dry_run. Read both, or a dry run the
// student typed would become a real install.
const fromNpm = (name: string) => process.env[`npm_config_${name.replace(/-/g, "_")}`];
const flag = (name: string) =>
  argv.includes(`--${name}`) || ["true", ""].includes(fromNpm(name) ?? "-");
const option = (name: string) => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : fromNpm(name) || undefined;
};
const [command, target] = argv.filter(
  (a, i) => !a.startsWith("--") && !argv[i - 1]?.match(/^--(key|confirm)$/),
);

try {
  if (command === "add" && target) {
    await addKit(ctx, target, { dryRun: flag("dry-run"), key: option("key") });
  } else if (command === "remove" && target) {
    await removeKit(ctx, target, { dropData: flag("drop-data"), confirm: option("confirm") });
  } else if (command === "list") {
    listKits(ctx);
  } else if (command === "doctor") {
    const problems = doctor(ctx);
    if (problems.length) {
      console.log(`✗ ${problems.length} problem${problems.length > 1 ? "s" : ""}:`);
      for (const p of problems) console.log(`  - ${p}`);
      process.exitCode = 1;
    } else console.log("✓ Kits look healthy.");
  } else if (command === "sync") {
    sync(ctx);
  } else {
    console.log(USAGE);
    process.exitCode = command ? 1 : 0;
  }
} catch (error) {
  if (!(error instanceof KitError)) throw error;
  console.error(`\n✗ ${error.message}`);
  process.exitCode = 1;
}
