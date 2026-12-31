import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { stripBlocks } from "../scripts/lib/examples";

const start = "// frugal:example:start";
const end = "// frugal:example:end";
it("removes independent blocks and preserves other lines", () => {
  const lines: number[] = [];
  expect(
    stripBlocks(`a\r\n  ${start}\r\nx\r\n  ${end}\r\nb\n${start}\n${end}`, "file", lines),
  ).toBe("a\r\nb\n");
  expect(lines).toEqual([2, 6]);
});
it("strips CSS comments", () => {
  expect(stripBlocks("/* frugal:example:start */\nx\n/* frugal:example:end */", "style.css")).toBe(
    "",
  );
});
it.each([start, end, `${start}\n${start}\n${end}\n${end}`])(
  "rejects malformed markers %s",
  (text) => {
    expect(() => stripBlocks(text, "file")).toThrow(/file:\d+:/);
  },
);
it.runIf(existsSync("DESIGN.md"))("approved sites have removed the examples", () => {
  execFileSync(process.execPath, ["scripts/strip-examples.ts", "--check"], { stdio: "inherit" });
});
