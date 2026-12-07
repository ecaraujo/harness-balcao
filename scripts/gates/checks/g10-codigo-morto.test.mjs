import test from 'node:test';
import assert from 'node:assert/strict';
import { parseKnipReport } from './g10-codigo-morto.mjs';

test('maps Knip JSON files, unused symbols, and dependencies', () => {
  const result = parseKnipReport('api', {
    issues: [
      { file: 'src/unused.ts', files: [{ name: 'src/unused.ts' }] },
      { file: 'src/service.ts', exports: [{ name: 'unusedExport' }] },
      { file: 'package.json', dependencies: [{ name: 'left-pad' }] },
    ],
  });
  assert.deepEqual(result, [
    { type: 'files', path: 'api/src/unused.ts' },
    { type: 'exports', path: 'api/src/service.ts', extra: 'unusedExport' },
    { type: 'dependencies', path: 'api/package.json', extra: 'left-pad' },
  ]);
});
