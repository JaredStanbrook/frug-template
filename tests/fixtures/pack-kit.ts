/**
 * Zip a kit folder the way a packed kit arrives: its files under `<name>/`.
 * For CI's install job (.github/workflows/ci.yml); frug-starters has the real
 * packer.
 *
 *   npx tsx tests/fixtures/pack-kit.ts tests/fixtures/kits/example out.zip
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { writeZip } from "../../scripts/lib/zip.ts";

const [dir, out] = process.argv.slice(2);
if (!dir || !out) throw new Error("Usage: tsx tests/fixtures/pack-kit.ts <kit folder> <out.zip>");
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) =>
    statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)],
  );
const name = basename(dir);
writeFileSync(
  out,
  writeZip(walk(dir).map((f) => ({ path: `${name}/${relative(dir, f)}`, data: readFileSync(f) }))),
);
console.log(`Packed ${name} to ${out}`);
