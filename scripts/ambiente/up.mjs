import { createHash } from "node:crypto";
import { open, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { allocatePorts } from "./lib/ports.mjs";
import { capture, run } from "./lib/exec.mjs";
import { identity, readState, writeState } from "./lib/state.mjs";
import { spawn } from "node:child_process";

const scriptDir = fileURLToPath(new URL(".", import.meta.url));
const git = await capture("git", ["rev-parse", "--show-toplevel"], { cwd: scriptDir });
if (git.code) fail("Execute npm run up de dentro de um checkout Git.");
const root = git.stdout.trim();
const id = identity(root);
const dir = join(root, ".balcao");
const stateFile = join(dir, "estado.json");
const prior = await readState(stateFile);

function fail(message) { console.error(`Falhou: ${message}`); process.exit(1); }
async function required(command, args, cwd = root) {
  const result = await capture(command, args, { cwd });
  if (result.code) fail(`${command} ${args.join(" ")} — ${result.stderr.trim() || "comando indisponível"}`);
  return result.stdout.trim();
}

const version = await required("node", ["--version"]);
if (Number(version.slice(1).split(".")[0]) < 22) fail(`Node.js >=22 é necessário (encontrado ${version}).`);
await required("npm", ["--version"]);
await required("docker", ["--version"]);
await required("docker", ["compose", "version"]);
await required("git", ["--version"]);

const worktrees = await required("git", ["worktree", "list", "--porcelain"]);
const reserved = new Set();
for (const line of worktrees.split("\n")) {
  if (!line.startsWith("worktree ")) continue;
  const other = resolve(line.slice(9));
  if (other === root) continue;
  const state = await readState(join(other, ".balcao", "estado.json"));
  if (state?.ports) Object.values(state.ports).forEach((port) => reserved.add(port));
}
async function groupAlive(pid) { try { process.kill(-pid, 0); return true; } catch { return false; } }
const ownUsed = new Set();
if (prior?.pids?.api && await groupAlive(prior.pids.api)) ownUsed.add("api");
if (prior?.pids?.web && await groupAlive(prior.pids.web)) ownUsed.add("web");
const ownDb = await capture("docker", ["ps", "--filter", `label=com.docker.compose.project=${prior?.composeProject ?? id.composeProject}`, "--format", "{{.Names}}"]);
if (ownDb.code === 0 && ownDb.stdout.trim()) ownUsed.add("db");
const ports = await allocatePorts(prior?.ports, reserved, ownUsed);
if (prior?.ports && Object.keys(ports).some((key) => ports[key] !== prior.ports[key])) {
  for (const pid of Object.values(prior.pids ?? {})) {
    if (!pid) continue;
    try { process.kill(-pid, "SIGTERM"); } catch {}
  }
  await delay(500);
}
const state = {
  slug: id.slug, composeProject: id.composeProject, ports,
  dbName: "balcao", uploadsDir: join(dir, "uploads"),
  pids: prior?.pids ?? { api: null, worker: null, web: null },
};
await mkdir(join(dir, "logs"), { recursive: true });
await mkdir(join(dir, "stamps"), { recursive: true });
await mkdir(state.uploadsDir, { recursive: true });
await writeState(stateFile, state);

for (const pkg of [root, join(root, "api"), join(root, "web")]) {
  const lock = join(pkg, "package-lock.json");
  const hash = createHash("sha256").update(await readFile(lock)).digest("hex");
  const stampFile = join(dir, "stamps", `${pkg === root ? "root" : pkg.slice(root.length + 1)}.sha256`);
  let stamp = "";
  try { stamp = await readFile(stampFile, "utf8"); } catch {}
  if (stamp.trim() !== hash || !existsSync(join(pkg, "node_modules"))) {
    const result = await run("npm", ["ci", "--no-audit", "--no-fund"], { cwd: pkg });
    if (result.code) fail(`npm ci falhou em ${pkg}`);
    await writeFile(stampFile, `${hash}\n`);
  }
}
await required("git", ["config", "core.hooksPath", ".githooks"]);

const composeEnv = { ...process.env, BALCAO_DB_PORT: String(ports.db) };
let result = await run("docker", ["compose", "-p", state.composeProject, "-f", join(root, "docker-compose.yml"), "up", "-d", "--wait"], { cwd: root, env: composeEnv });
if (result.code) fail("Postgres não subiu; verifique Docker Desktop/daemon e as portas disponíveis.");

const apiEnv = [
  "# Gerado por npm run up. Não edite: mude via variáveis de ambiente do npm run up.",
  `DATABASE_URL=postgresql://balcao:balcao@localhost:${ports.db}/balcao`,
  `DATABASE_URL_TEST=postgresql://balcao:balcao@localhost:${ports.db}/balcao_test`,
  "JWT_SECRET=dev-secret", `AI_MODE=${process.env.AI_MODE || "fake"}`,
  `OPENAI_API_KEY=${process.env.OPENAI_API_KEY || ""}`, `UPLOAD_DIR=${state.uploadsDir}`,
  `PORT=${ports.api}`, `CORS_ORIGIN=http://localhost:${ports.web}`, "TRIAGE_INTERVAL_MS=2000", "",
].join("\n");
await writeFile(join(root, "api", ".env"), apiEnv);
await writeFile(join(root, "web", ".env.local"), `VITE_API_URL=http://localhost:${ports.api}\n`);
for (const args of [["npx", "prisma", "generate"], ["npx", "prisma", "migrate", "deploy"], ["npm", "run", "seed"]]) {
  result = await run(args[0], args.slice(1), { cwd: join(root, "api") });
  if (result.code) fail(`${args.join(" ")} falhou`);
}

const services = [
  ["api", "npm", ["run", "dev"], join(root, "api"), process.env],
  ["worker", "npm", ["run", "worker"], join(root, "api"), process.env],
  ["web", "npm", ["run", "dev"], join(root, "web"), { ...process.env, WEB_PORT: String(ports.web) }],
];
async function alive(pid) { try { process.kill(-pid, 0); return true; } catch { return false; } }
async function healthy(name) {
  const url = name === "api" ? `http://localhost:${ports.api}/api/health` : `http://localhost:${ports.web}/`;
  for (let n = 0; n < 180; n++) {
    try { if ((await fetch(url)).status === 200) return true; } catch {}
    await delay(500);
  }
  return false;
}
for (const [name, command, args, cwd, extraEnv] of services) {
  if (state.pids[name] && await alive(state.pids[name])) {
    if (name === "worker" || await healthy(name)) continue;
    try { process.kill(-state.pids[name], "SIGTERM"); } catch {}
  }
  const log = await open(join(dir, "logs", `${name}.log`), "a");
  const child = spawn(command, args, { cwd, env: { ...extraEnv, ...(name === "web" ? { WEB_PORT: String(ports.web) } : {}) }, detached: true, stdio: ["ignore", log.fd, log.fd] });
  child.unref();
  await log.close();
  state.pids[name] = child.pid;
  await writeState(stateFile, state);
  if (name === "worker") await delay(3000);
  else if (!(await healthy(name))) fail(`${name}. Log: ${join(dir, "logs", `${name}.log`)}`);
}
const workerLog = await readFile(join(dir, "logs", "worker.log"), "utf8").catch(() => "");
if (!(await alive(state.pids.worker)) || !workerLog.includes("worker de triagem rodando")) fail(`worker. Log: ${join(dir, "logs", "worker.log")}`);
console.log(`Balcão no ar (cópia ${state.slug})\n  API:     http://localhost:${ports.api}\n  Front:   http://localhost:${ports.web}\n  Banco:   postgresql://balcao:***@localhost:${ports.db}/balcao (projeto Docker ${state.composeProject})\n  Anexos:  ${state.uploadsDir}\n  Logs:    ${join(dir, "logs")}\n  Derrubar: npm run down`);
