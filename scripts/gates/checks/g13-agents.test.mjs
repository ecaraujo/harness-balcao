import test from 'node:test';
import assert from 'node:assert/strict';
import { extractBackticks, isPathReference } from './g13-agents.mjs';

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
