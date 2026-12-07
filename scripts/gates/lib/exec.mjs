import { spawn } from "node:child_process";

export function execute(command, args = [], options = {}) {
  return new Promise((resolve) => {
    let child;
    try { child = spawn(command, args, { cwd: options.cwd, env: options.env ?? process.env, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (error) { resolve({ code: 1, stdout: "", stderr: String(error) }); return; }
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => { stdout += chunk; });
    child.stderr.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });
    child.once("error", (error) => resolve({ code: 1, stdout, stderr: `${stderr}${error}` }));
    child.once("close", (code) => resolve({ code: code ?? 1, stdout, stderr }));
  });
}
