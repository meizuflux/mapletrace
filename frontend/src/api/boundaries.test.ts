import ts from "typescript";
import { expect, it } from "vitest";

const modules = import.meta.glob<string>(
  ["../**/*.{ts,tsx}", "!../**/*.test.*", "!../api/**"],
  { eager: true, query: "?raw", import: "default" },
);

it("keeps network access inside the API adapters", () => {
  expect(Object.keys(modules)).toContain("../App.tsx");
  const violations: string[] = [];
  for (const [path, source] of Object.entries(modules)) {
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
    function visit(node: ts.Node) {
      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const target = node.expression.getText(file);
        if (
          /^(?:(?:window|globalThis|self)\.)?(?:fetch|XMLHttpRequest|EventSource|WebSocket)$/.test(
            target,
          )
        ) {
          const { line } = file.getLineAndCharacterOfPosition(
            node.getStart(file),
          );
          violations.push(`${path}:${line + 1} ${target}`);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(file);
  }
  expect(violations).toEqual([]);
});
