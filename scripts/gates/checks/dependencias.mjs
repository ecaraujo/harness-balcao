import { join } from "node:path";
import { execute } from "../lib/exec.mjs";
import { relativePath } from "../lib/paths.mjs";

export async function run({ root }) {
  const result = await execute("node", [join(root, "node_modules/dependency-cruiser/bin/dependency-cruiser.mjs"), "--config", ".dependency-cruiser.cjs", "--output-type", "json", "api/src", "api/prisma", "api/test", "web/src", "web/vite.config.ts"], { cwd: root });
  let report;
  try { report = JSON.parse(result.stdout); }
  catch { return { id: "G4", titulo: "dependências e camadas", violacoes: [{ id: "G4", arquivo: ".dependency-cruiser.cjs", detalhe: `dependency-cruiser saiu com ${result.code}: ${result.stderr || result.stdout}` }] }; }
  const violations = [];
  const details = [];
  for (const violation of report.summary?.violations ?? []) {
    const id = violation.rule.name.split("-")[0];
    const involved = id === "G9" && violation.cycle?.length ? violation.cycle.map((item) => item.name) : [violation.from];
    for (const from of involved) violations.push({ id, arquivo: relativePath(from) });
    details.push({ id, text: violation.from + ' -> ' + violation.to + ' (' + (violation.comment || 'dependência proibida') + ')' });
  }
  if (result.code && !violations.length) violations.push({ id: "G4", arquivo: ".dependency-cruiser.cjs", detalhe: `dependency-cruiser saiu com código ${result.code}: ${result.stderr}` });
  return ["G4", "G6", "G7", "G8", "G9", "G11"].map((id) => ({
    id, titulo: { G4: "http sem banco", G6: "serviços sem HTTP", G7: "openai em integrations", G8: "front sem API", G9: "sem ciclos", G11: "Prisma só em repositories" }[id],
    violacoes: violations.filter((item) => item.id === id),
    detalhe: details.filter((item) => item.id === id).map((item) => item.text).join("\n"),
  }));
}
