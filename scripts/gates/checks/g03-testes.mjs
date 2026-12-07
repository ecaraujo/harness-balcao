import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { execute } from "../lib/exec.mjs";

export async function run({ root }) {
  const folder = await mkdtemp(join(tmpdir(), "balcao-vitest-"));
  const output = join(folder, "vitest.json");
  try {
    const result = await execute("node", [join(root, "api/node_modules/vitest/vitest.mjs"), "run", "--reporter=default", "--reporter=json", `--outputFile.json=${output}`], { cwd: join(root, "api") });
    let report;
    try { report = JSON.parse(await readFile(output, "utf8")); }
    catch { return { id: "G3", titulo: "testes unitários", violacoes: [{ id: "G3", arquivo: "api/vitest.config.mts", detalhe: `Vitest saiu com ${result.code}; JSON ausente ou inválido: ${result.stderr}` }] }; }
    const violations = (report.testResults ?? []).filter((test) => test.status === "failed").map((test) => ({ id: "G3", arquivo: relative(root, test.name).split(sep).join("/") }));
    if (result.code && !violations.length) violations.push({ id: "G3", arquivo: "api/vitest.config.mts", detalhe: `Vitest saiu com código ${result.code}` });
    return { id: "G3", titulo: "testes unitários", violacoes: violations, detalhe: result.stderr.trim() };
  } finally { await rm(folder, { recursive: true, force: true }); }
}
