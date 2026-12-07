import { join } from "node:path";
import { execute } from "../lib/exec.mjs";

export async function run({ root }) {
  const result = await execute("node", [join(root, "node_modules/eslint/bin/eslint.js"), "--format", "json", "--max-warnings", "0", "api", "web"], { cwd: root });
  let reports;
  try { reports = JSON.parse(result.stdout); }
  catch { return { id: "G2", titulo: "lint", violacoes: [{ id: "G2", arquivo: "eslint.config.mjs", detalhe: `ESLint saiu com ${result.code}: ${result.stderr || result.stdout}` }] }; }
  const violations = [];
  const detail = [];
  for (const report of reports) {
    if (!report.messages.length) continue;
    const arquivo = report.filePath.slice(root.length + 1).replaceAll("\\", "/");
    violations.push({ id: "G2", arquivo });
    detail.push(`${arquivo}: ${report.messages.map((message) => `${message.line ?? 0}:${message.column ?? 0} ${message.message}`).join("; ")}`);
  }
  if (result.code && !violations.length) violations.push({ id: "G2", arquivo: "eslint.config.mjs", detalhe: `ESLint saiu com código ${result.code}: ${result.stderr}` });
  return { id: "G2", titulo: "lint", violacoes: violations, detalhe: detail.join("\n") };
}
