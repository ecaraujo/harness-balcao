import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { capture, run } from "./lib/exec.mjs";
import { readState, writeState } from "./lib/state.mjs";

const scriptDir = fileURLToPath(new URL(".", import.meta.url));
const rootResult = await capture("git", ["rev-parse", "--show-toplevel"], { cwd: scriptDir });
if (rootResult.code) {
  console.log("Nada a derrubar nesta cópia");
  process.exit(0);
}
const root = rootResult.stdout.trim();
const stateFile = join(root, ".balcao", "estado.json");
const state = await readState(stateFile);
if (!state) {
  console.log("Nada a derrubar nesta cópia");
  process.exit(0);
}

async function stopGroup(pid) {
  if (!pid) return;
  try { process.kill(-pid, "SIGTERM"); } catch (error) { if (error.code === "ESRCH") return; }
  for (let i = 0; i < 100; i++) {
    try { process.kill(-pid, 0); } catch (error) { if (error.code === "ESRCH") return; }
    await delay(100);
  }
  try { process.kill(-pid, "SIGKILL"); } catch (error) { if (error.code !== "ESRCH") throw error; }
}

for (const name of ["api", "worker", "web"]) await stopGroup(state.pids?.[name]);
const compose = await run("docker", ["compose", "-p", state.composeProject, "-f", join(root, "docker-compose.yml"), "down"], { cwd: root });
if (compose.code) {
  console.error("Falhou ao derrubar o projeto Docker desta cópia.");
  process.exitCode = 1;
} else {
  state.pids = { api: null, worker: null, web: null };
  await writeState(stateFile, state);
  console.log(`Derrubada a cópia ${state.slug}; portas reservadas: API ${state.ports.api}, Front ${state.ports.web}, Banco ${state.ports.db}.`);
}
