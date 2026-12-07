import test from 'node:test';
import assert from 'node:assert/strict';
import { formatViolations, parseOnly } from './output.mjs';

test('formats violations by rule and file, with deduplication and package name', () => {
  const results = [
    { id: 'G2', violacoes: [{ id: 'G2', arquivo: 'web/src/z.ts' }] },
    { id: 'G10', violacoes: [{ id: 'G10', arquivo: 'api/package.json', extra: 'left-pad' }] },
    { id: 'G2', violacoes: [{ id: 'G2', arquivo: 'web/src/z.ts' }, { id: 'G2', arquivo: 'api/src/a.ts' }] },
  ];
  assert.deepEqual(formatViolations(results), ['G2 api/src/a.ts', 'G2 web/src/z.ts', 'G10 api/package.json left-pad']);
});

test('--only accepts a comma separated rule list', () => {
  assert.deepEqual([...parseOnly(['--only', 'G1,G10,G13'])], ['G1', 'G10', 'G13']);
  assert.throws(() => parseOnly(['--only', 'G14']));
  assert.throws(() => parseOnly(['--all']));
});
