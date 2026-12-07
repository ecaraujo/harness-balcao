import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanSource } from './fonte.mjs';

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'balcao-source-gates-'));
  for (const path of ['api/src/config', 'api/src/http', 'api/src/services', 'api/src/jobs', 'api/src/repositories', 'api/src/domain', 'web/src/config', 'web/src']) {
    await mkdir(join(root, path), { recursive: true });
  }
  return root;
}

test('G5 and G12 detect environment and fixed endpoint variants outside config', async () => {
  const root = await fixture();
  try {
    await writeFile(join(root, 'api/src/config/safe.ts'), 'process.env.PORT;');
    await writeFile(join(root, 'web/src/config/safe.ts'), 'import.meta.env.VITE_API_URL;');
    await writeFile(join(root, 'api/src/services/probe.ts'), [
      "process['env'].PORT;",
      'const { env } = process;',
      'const p = process;',
      "import { env } from 'node:process';",
      "const a = 'http://localhost:4000';",
      'const b = ' + String.fromCharCode(96) + 'http://localhost:\${port}' + String.fromCharCode(96) + ';',
      "const c = '/tmp/balcao/file';",
      'app.listen(4000);',
    ].join('\n'));
    await writeFile(join(root, 'web/src/probe.ts'), [
      "import.meta['env'].VITE_API_URL;",
      'const { env } = import.meta;',
      'const p = process;',
    ].join('\n'));
    const result = await scanSource({ root });
    const rules = result.violations.map((item) => item.id + ':' + item.arquivo);
    assert.ok(rules.includes('G5:api/src/services/probe.ts'));
    assert.ok(rules.includes('G5:web/src/probe.ts'));
    assert.ok(rules.includes('G12:api/src/services/probe.ts'));
    assert.equal(rules.some((item) => item.includes('/config/')), false);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('AST import collector catches type imports, dynamic imports, Prisma and longer cycles', async () => {
  const root = await fixture();
  try {
    await writeFile(join(root, 'api/src/repositories/repo.ts'), 'export type Repo = string;');
    await writeFile(join(root, 'api/src/domain/item.ts'), 'export type Item = string;');
    await writeFile(join(root, 'api/src/http/probe.ts'), "import type { Repo } from '../repositories/repo'; export type H = Repo;");
    await writeFile(join(root, 'api/src/services/probe.ts'), "import type { Request } from 'express'; import('../http/probe'); export type I = typeof import('openai');");
    await writeFile(join(root, 'api/src/jobs/probe.ts'), "import type { PrismaClient } from '@prisma/client'; export type P = PrismaClient;");
    await writeFile(join(root, 'web/src/probe.ts'), "import type { Item } from '../../api/src/domain/item'; export type W = Item;");
    await writeFile(join(root, 'web/src/config/safe.ts'), 'export const ok = 1;');
    await writeFile(join(root, 'api/src/services/cycle-a.ts'), "import './cycle-b';");
    await writeFile(join(root, 'api/src/services/cycle-b.ts'), "import './cycle-c';");
    await writeFile(join(root, 'api/src/services/cycle-c.ts'), "import './cycle-a';");
    const result = await scanSource({ root });
    const rules = new Set(result.violations.map((item) => item.id + ':' + item.arquivo));
    for (const item of [
      'G4:api/src/http/probe.ts', 'G6:api/src/services/probe.ts', 'G7:api/src/services/probe.ts',
      'G8:web/src/probe.ts', 'G11:api/src/jobs/probe.ts', 'G9:api/src/services/cycle-a.ts',
      'G9:api/src/services/cycle-b.ts', 'G9:api/src/services/cycle-c.ts',
    ]) assert.ok(rules.has(item), item);
  } finally { await rm(root, { recursive: true, force: true }); }
});
