import { readFile, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join, resolve } from 'node:path';

const knownExtension = /\.(md|mjs|cjs|js|ts|tsx|json|sh|yml|yaml|sql|prisma|txt|toml)$/i;
export function extractBackticks(text) { return [...text.matchAll(/\x60([^\x60]+)\x60/g)].map((match) => match[1]); }
export function extractMarkdownLinks(text) { return [...text.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)/g)].map((match) => match[1]); }
export function isPathReference(value) {
  return (value.includes('/') || knownExtension.test(value)) && !/^[-#]|\s|<|\*|\{|https?:|mailto:/i.test(value);
}

async function exists(path) {
  try { await access(path, constants.F_OK); return true; } catch { return false; }
}

export async function findMissingPaths(root, text) {
  const references = [];
  for (const item of extractBackticks(text)) {
    // Check every path-like token, including arguments embedded in commands.
    for (const token of item.split(/\s+/)) {
      const candidate = token.replace(/^['"`]+|['"`,;:.)]+$/g, '').replace(/:\d+$/, '');
      if (isPathReference(candidate)) references.push(candidate);
    }
  }
  for (const target of extractMarkdownLinks(text)) {
    const candidate = target.split(/[?#]/, 1)[0];
    if (candidate && !/^(?:[a-z]+:|\/|#)/i.test(candidate)) references.push(candidate);
  }
  const missing = [];
  for (const path of new Set(references)) if (!(await exists(resolve(root, path)))) missing.push(path);
  return missing;
}

export async function run({ root }) {
  const violations = [];
  const details = [];
  let text;
  try { text = await readFile(join(root, 'AGENTS.md'), 'utf8'); }
  catch {
    text = '';
    violations.push({ id: 'G13', arquivo: 'AGENTS.md', detalhe: 'arquivo ausente' });
    details.push('AGENTS.md não existe');
  }
  const lines = text.split(/\r?\n/);
  const lineCount = lines.length - (lines.at(-1) === '' ? 1 : 0);
  if (lineCount > 60) { violations.push({ id: 'G13', arquivo: 'AGENTS.md', detalhe: lineCount + ' linhas; máximo 60' }); details.push('AGENTS.md tem ' + lineCount + ' linhas (máximo 60)'); }
  for (const path of await findMissingPaths(root, text)) {
    violations.push({ id: 'G13', arquivo: 'AGENTS.md', detalhe: 'caminho inexistente: ' + path });
    details.push('caminho inexistente: ' + path);
  }
  const rootPkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  const packages = new Map([['.', rootPkg]]);
  for (const textPart of extractBackticks(text)) {
    let match = textPart.match(/^npm run ([^\s]+)/);
    if (match && !rootPkg.scripts?.[match[1]]) {
      violations.push({ id: 'G13', arquivo: 'AGENTS.md', detalhe: 'script raiz inexistente: ' + match[1] });
      details.push('script raiz inexistente: ' + match[1]);
    }
    match = textPart.match(/^npm --prefix ([^\s]+) run ([^\s]+)/);
    if (match) {
      if (!packages.has(match[1])) {
        try { packages.set(match[1], JSON.parse(await readFile(join(resolve(root, match[1]), 'package.json'), 'utf8'))); }
        catch { packages.set(match[1], null); }
      }
      if (!packages.get(match[1])?.scripts?.[match[2]]) {
        violations.push({ id: 'G13', arquivo: 'AGENTS.md', detalhe: 'comando inexistente: npm --prefix ' + match[1] + ' run ' + match[2] });
        details.push('comando inexistente: npm --prefix ' + match[1] + ' run ' + match[2]);
      }
    }
    match = textPart.match(/^cd ([^\s]+) && npm run ([^\s]+)/);
    if (match) {
      if (!packages.has(match[1])) {
        try { packages.set(match[1], JSON.parse(await readFile(join(resolve(root, match[1]), 'package.json'), 'utf8'))); }
        catch { packages.set(match[1], null); }
      }
      if (!packages.get(match[1])?.scripts?.[match[2]]) {
        violations.push({ id: 'G13', arquivo: 'AGENTS.md', detalhe: 'comando inexistente: cd ' + match[1] + ' && npm run ' + match[2] });
        details.push('comando inexistente: cd ' + match[1] + ' && npm run ' + match[2]);
      }
    }
  }
  const claude = await readFile(join(root, 'CLAUDE.md'), 'utf8').catch(() => '');
  if (!claude.includes('AGENTS.md')) { violations.push({ id: 'G13', arquivo: 'CLAUDE.md', detalhe: 'não aponta para AGENTS.md' }); details.push('CLAUDE.md não aponta para AGENTS.md'); }
  return { id: 'G13', titulo: 'instruções verificáveis', violacoes: violations, detalhe: details.join('\n') };
}
