import { root } from './lib/paths.mjs';
import { run as typeCheck } from './checks/g01-tipos.mjs';
import { run as lintCheck } from './checks/g02-lint.mjs';
import { run as testCheck } from './checks/g03-testes.mjs';
import { run as dependencyCheck } from './checks/dependencias.mjs';
import { run as sourceChecks } from './checks/fonte.mjs';
import { run as deadCodeCheck } from './checks/g10-codigo-morto.mjs';
import { run as agentsCheck } from './checks/g13-agents.mjs';
import { formatViolations, parseOnly } from './lib/output.mjs';

const labels = {
  G1: 'tipos', G2: 'lint', G3: 'testes unitários', G4: 'http sem banco', G5: 'ambiente por config',
  G6: 'serviços sem HTTP', G7: 'openai em integrations', G8: 'front sem API', G9: 'sem ciclos',
  G10: 'código morto', G11: 'Prisma só em repositories', G12: 'sem endereços fixos', G13: 'instruções verificáveis',
};
const tips = {
  G1: 'corrija o tipo no arquivo apontado e mantenha os dois tsconfig sem exclusões.',
  G2: 'remova variáveis/imports sem uso, any explícito e comentários de supressão.',
  G3: 'corrija o teste unitário sem depender de banco nem de .env.',
  G4: 'injete serviços nas rotas; acesso a dados deve ficar em services → repositories.',
  G5: 'leia variáveis de ambiente somente em api/src/config ou web/src/config.',
  G6: 'mantenha serviços independentes de Express, Multer e da camada HTTP.',
  G7: 'mantenha o cliente OpenAI em api/src/integrations.',
  G8: 'mantenha tipos do front locais em web/src.',
  G9: 'quebre o ciclo extraindo tipos ou contratos para um módulo de domínio.',
  G10: 'remova arquivos, exports e dependências sem uso.',
  G11: 'importe Prisma somente em api/src/repositories.',
  G12: 'injete endereços e portas pela configuração da cópia.',
  G13: 'corrija os comandos, caminhos e tamanho do AGENTS.md.',
};
const args = process.argv.slice(2);
let only = null;
try { only = parseOnly(args); }
catch (error) { console.error(error.message); process.exit(2); }

const ctx = { root };
const results = [];
const checks = [
  { ids: ['G1'], id: 'G1', run: async () => [await typeCheck(ctx)] },
  { ids: ['G2'], id: 'G2', run: async () => [await lintCheck(ctx)] },
  { ids: ['G3'], id: 'G3', run: async () => [await testCheck(ctx)] },
  { ids: ['G4', 'G6', 'G7', 'G8', 'G9', 'G11'], id: 'G4', run: async () => await dependencyCheck(ctx) },
  { ids: ['G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G11', 'G12'], id: 'G5', run: async () => await sourceChecks(ctx) },
  { ids: ['G10'], id: 'G10', run: async () => [await deadCodeCheck(ctx)] },
  { ids: ['G13'], id: 'G13', run: async () => [await agentsCheck(ctx)] },
];
for (const check of checks) {
  if (only && !check.ids.some((id) => only.has(id))) continue;
  try { results.push(...await check.run()); }
  catch (error) { results.push({ id: check.id, titulo: labels[check.id], violacoes: [{ id: check.id, arquivo: 'scripts/gates/run.mjs', detalhe: String(error) }] }); }
}
const idsToShow = only ? [...only].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))) : Object.keys(labels);
for (const id of idsToShow) {
  const violations = results.flatMap((result) => result.violacoes).filter((item) => item.id === id);
  console.log((violations.length ? '[falhou] ' : '[ok] ') + id + ' ' + labels[id] + (violations.length ? ' (' + violations.length + ')' : ''));
}
const details = new Set();
for (const result of results) {
  const violations = result.violacoes.filter((violation) => !only || only.has(violation.id));
  if (!violations.length) continue;
  for (const violation of violations) if (violation.detalhe) details.add(violation.arquivo + ': ' + violation.detalhe);
  if (result.detalhe) for (const line of result.detalhe.split('\n').filter(Boolean)) details.add(line);
}
if (details.size) {
  console.log('Detalhes e orientação:');
  console.log([...details].map((line) => '  ' + line).join('\n'));
  const ids = [...new Set(results.flatMap((result) => result.violacoes.map((item) => item.id)))].filter((id) => !only || only.has(id)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  for (const id of ids) if (tips[id]) console.log('  ' + id + ': ' + tips[id]);
}
const finalLines = formatViolations(results, only);
console.log('Violações (' + finalLines.length + '):');
if (finalLines.length) console.log(finalLines.join('\n'));
else console.log('Nenhuma violação.');
process.exitCode = finalLines.length ? 1 : 0;
