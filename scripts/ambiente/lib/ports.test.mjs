import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { allocatePorts } from "./ports.mjs";

test("allocator skips ports reserved by another worktree", async () => {
  const ports = await allocatePorts(null, new Set([4000, 5173, 5432]));
  assert.equal(ports.api, 4001);
  assert.equal(ports.web, 5174);
  assert.equal(ports.db, 5433);
});

test("allocator preserves free existing ports", async () => {
  const ports = await allocatePorts({ api: 14000, web: 15173, db: 15432 });
  assert.deepEqual(ports, { api: 14000, web: 15173, db: 15432 });
});

test("allocator skips a port occupied by a listener", async () => {
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const occupied = server.address().port;
  const ports = await allocatePorts(null, new Set(), new Set(), { api: occupied, web: occupied + 1, db: occupied + 2 });
  assert.equal(ports.api, occupied + 1);
  assert.notEqual(ports.api, occupied);
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});
