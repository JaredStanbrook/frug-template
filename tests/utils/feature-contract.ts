import { posix } from "node:path";
import ts from "typescript";

// Keep these module paths in sync with docs/feature-contract.md.
const supported = new Set([
  "types",
  "schema/common",
  "lib/crypto",
  "lib/dates",
  "lib/validator",
  "lib/htmx-helpers",
  "lib/kits",
  "kits",
  "services/access.service",
  "services/access-gate.service",
  "middleware/browser-write.middleware",
  "middleware/guard.middleware",
  "mcp/tools/define",
  "views/lib/utils",
]);
const restricted = new Map([
  ["worker/core/kits", ["reservedSegment"]],
  ["worker/core/services/access-gate.service", ["gateMode", "liveLink"]],
  ["worker/core/lib/crypto", ["generatePin", "hashPassword", "verifyPassword"]],
]);
const extension = /\.[cm]?[jt]sx?$/;
const feature = (file: string) => file.match(/^worker\/features\/([^/]+)\//)?.[1];

function resolve(file: string, name: string) {
  const path = name
    .replace(/^@server\//, "worker/core/")
    .replace(/^@views\//, "worker/core/views/")
    .replace(/^@components\//, "worker/core/components/");
  return posix
    .normalize(path.startsWith(".") ? posix.join(posix.dirname(file), path) : path)
    .replace(extension, "");
}

export function violations(files: Record<string, string>) {
  const errors = new Set<string>();
  const graph = new Map<string, string[]>();
  for (const [file, source] of Object.entries(files)) {
    const path = file.replace(extension, "");
    const isService = !!feature(file) && /\/(services\/|service$|[^/]+\.service$)/.test(path);
    const route = !!feature(file) && /\/routes?(\/|$)/.test(path);
    const deps: string[] = [];
    graph.set(path, deps);
    if (
      path === "worker/site/app" ||
      /^worker\/site\/routes\/admin\/(logs|analytics|access)$/.test(path)
    )
      errors.add(file + " duplicates a core workflow");
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    function visit(node: ts.Node) {
      if (
        route &&
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        /^(select|selectDistinct|insert|update|delete|batch|run|all|execute|prepare)$/.test(
          node.expression.name.text,
        ) &&
        /(^|\.)db$/.test(node.expression.expression.getText(ast))
      )
        errors.add(file + " performs persistence");
      const spec =
        ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
          ? node.moduleSpecifier
          : ts.isCallExpression(node) &&
              (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
                node.expression.getText(ast) === "require")
            ? node.arguments[0]
            : ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)
              ? node.argument.literal
              : undefined;
      if (spec && ts.isStringLiteralLike(spec)) {
        const target = resolve(file, spec.text);
        deps.push(target);
        const allowed = restricted.get(target);
        if (allowed) {
          const clause = ts.isImportDeclaration(node)
            ? node.importClause?.namedBindings
            : ts.isExportDeclaration(node)
              ? node.exportClause
              : undefined;
          if (
            !clause ||
            !(ts.isNamedImports(clause) || ts.isNamedExports(clause)) ||
            clause.elements.some((e) => !allowed.includes((e.propertyName ?? e.name).text))
          )
            deps.push(target + "/private");
        }
        if (isService && (target === "hono" || target.startsWith("hono/")))
          errors.add(file + " imports HTTP context");
        if (isService && /\/(views|routes|components)(\/|$)/.test(target))
          errors.add(file + " imports views or HTTP routes");
        if (path.startsWith("worker/core/") && feature(target))
          errors.add(file + " imports " + target);
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }
  for (const file of graph.keys()) {
    const owner = feature(file);
    if (!owner) continue;
    const seen = new Set<string>();
    function follow(path: string) {
      if (seen.has(path)) return;
      seen.add(path);
      for (const target of graph.get(path) ?? []) {
        if (feature(target) && feature(target) !== owner)
          errors.add(file + " reaches another feature via " + path + " → " + target);
        else if (target.startsWith("worker/core/")) {
          if (!supported.has(target.slice("worker/core/".length)))
            errors.add(file + " uses internal " + target);
        } else if (target.startsWith("worker/"))
          follow(graph.has(target) ? target : target + "/index");
      }
    }
    follow(file);
  }
  return [...errors];
}
