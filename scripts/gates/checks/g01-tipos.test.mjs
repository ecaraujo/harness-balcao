import test from "node:test";
import assert from "node:assert/strict";
import { parseTscOutput } from "./g01-tipos.mjs";

test("parses TypeScript diagnostics with a source file", () => {
  assert.deepEqual(parseTscOutput("src/exemplo.ts(2,3): error TS2322: Type 'string' is not assignable to type 'number'."), [
    { path: "src/exemplo.ts", line: "2", column: "3", code: "TS2322", message: "Type 'string' is not assignable to type 'number'." },
  ]);
});

test("leaves diagnostics without a source file for the package fallback", () => {
  assert.deepEqual(parseTscOutput("error TS18003: No inputs were found."), []);
});
