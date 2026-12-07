import test from "node:test";
import assert from "node:assert/strict";
import { identity } from "./state.mjs";

test("identity makes stable sanitized worktree identifiers", () => {
  const first = identity("/tmp/Cópia A");
  assert.equal(first.slug, identity("/tmp/Cópia A").slug);
  assert.match(first.slug, /^[a-z0-9-]+-[a-f0-9]{8}$/);
  assert.match(first.composeProject, /^[a-z0-9_-]+$/);
});
