import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { extractBackticks, extractMarkdownLinks, findMissingPaths, isPathReference } from './g13-agents.mjs';

test('extracts inline references and commands', () => {
  const tick = String.fromCharCode(96);
  assert.deepEqual(extractBackticks(tick + 'api/src/main.ts' + tick + ' and ' + tick + 'npm run up' + tick), ['api/src/main.ts', 'npm run up']);
});

test('path detection skips placeholders, globs, URLs, and commands', () => {
  assert.equal(isPathReference('docs/gates.md'), true);
  assert.equal(isPathReference('api/src/<arquivo>.ts'), false);
  assert.equal(isPathReference('api/src/**/*.ts'), false);
  assert.equal(isPathReference('http://localhost:4000'), false);
  assert.equal(isPathReference('npm run up'), false);
});

test('finds nonexistent paths embedded in commands between backticks', async () => {
  const root = await mkdtemp(join(tmpdir(), 'g13-command-'));
  try {
    await mkdir(join(root, 'docs'));
    assert.deepEqual(await findMissingPaths(root, '`cat docs/nao-existe.md`'), ['docs/nao-existe.md']);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('finds broken relative Markdown links', async () => {
  const root = await mkdtemp(join(tmpdir(), 'g13-link-'));
  try {
    await writeFile(join(root, 'AGENTS.md'), '[x](docs/nao-existe.md)');
    assert.deepEqual(extractMarkdownLinks('[x](docs/nao-existe.md)'), ['docs/nao-existe.md']);
    assert.deepEqual(await findMissingPaths(root, '[x](docs/nao-existe.md)'), ['docs/nao-existe.md']);
  } finally { await rm(root, { recursive: true, force: true }); }
});
