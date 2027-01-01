import { globSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

it("keeps core independent of features and features independent of each other", () => {
  const violations: string[] = [];
  for (const path of globSync("worker/{core,features}/**/*.{ts,tsx,mts,cts,js,jsx}")) {
    const file = path.replaceAll("\\", "/");
    const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest);
    const owner = file.split("/").slice(0, 3).join("/");
    function visit(node: ts.Node) {
      const module =
        ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
          ? node.moduleSpecifier
          : ts.isCallExpression(node) &&
              (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
                node.expression.getText(source) === "require")
            ? node.arguments[0]
            : ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)
              ? node.argument.literal
              : undefined;
      if (module && ts.isStringLiteralLike(module)) {
        const path = module.text
          .replace(/^@server\//, "worker/core/")
          .replace(/^@views\//, "worker/core/views/")
          .replace(/^@components\//, "worker/core/components/");
        const target = posix.normalize(
          path.startsWith(".") ? posix.join(posix.dirname(file), path) : path,
        );
        if (target.startsWith("worker/features/") && !target.startsWith(owner + "/"))
          violations.push(file + " → " + module.text);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  expect(violations).toEqual([]);
});
