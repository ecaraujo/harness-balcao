import { join } from "node:path";
import { execute } from "../lib/exec.mjs";
import { relativePath } from "../lib/paths.mjs";

export function parseTscOutput(output) {
  return output.split(/\r?\n/).flatMap((line) => {
    const match = line.match(/^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/);
    return match ? [{ path: match[1].replaceAll("\\", "/"), line: match[2], column: match[3], code: match[4], message: match[5] }] : [];
  });
}

export async function run({ root }) {
  const violations = [];
  const details = [];
  for (const pkg of ["api", "web"]) {
    const result = await execute("node", [join(root, pkg, "node_modules/typescript/bin/tsc"), "--noEmit", "--pretty", "false", "-p", `${pkg}/tsconfig.json`], { cwd: root });
    const output = result.stdout + "\n" + result.stderr;
    const parsed = parseTscOutput(output);
    for (const error of parsed) {
      violations.push({ id: "G1", arquivo: relativePath(error.path), detalhe: error.path + "(" + error.line + "," + error.column + "): " + error.code + " " + error.message });
    }
    if (result.code && !parsed.length) violations.push({ id: "G1", arquivo: pkg + "/tsconfig.json", detalhe: "tsc saiu com código " + result.code + ": " + result.stderr.trim() });
    else if (result.code) details.push(...output.split(/\r?\n/).filter(Boolean));
  }
  return { id: "G1", titulo: "tipos", violacoes: violations, detalhe: details.join("\n") };
}
