export const examplePaths = [
  "examples",
  "worker/features/notes/routes.tsx",
  "worker/features/notes/views",
  "worker/features/notes/service.ts",
  "worker/features/notes/tools.ts",
  "worker/features/notes/tests",
  "tests/demo.test.ts",
];

export function stripBlocks(text: string, path: string, lines: number[] = []) {
  let start = 0;
  const kept = text.split(/(?<=\n)/).filter((line, index) => {
    const marker = line.trim().replace(/^\/\* (frugal:example:\w+) \*\/$/, "// $1");
    if (marker === "// frugal:example:start") {
      if (start) throw new Error(`${path}:${index + 1}: nested example block`);
      start = index + 1;
      lines.push(start);
    } else if (marker === "// frugal:example:end") {
      if (!start) throw new Error(`${path}:${index + 1}: unmatched example end`);
      start = 0;
      return false;
    }
    return !start;
  });
  if (start) throw new Error(`${path}:${start}: unmatched example start`);
  return kept.join("");
}

export const withoutNoteSchema = (after: string) =>
  after.replace(/^export \* from "\.\.\/features\/notes\/schema";$/m, "export {};");
