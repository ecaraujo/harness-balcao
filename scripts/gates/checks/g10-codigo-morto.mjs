import { join } from "node:path";
import { execute } from "../lib/exec.mjs";
import { relativePath } from "../lib/paths.mjs";

const issueTypes = new Set(["files", "dependencies", "devDependencies", "optionalPeerDependencies", "unlisted", "binaries", "unresolved", "exports", "types", "nsExports", "nsTypes", "enumMembers", "classMembers", "namespaceMembers", "duplicates"]);

export function parseKnipReport(pkg, report) {
  const parsed = [];
  for (const group of report.issues ?? []) {
    for (const type of issueTypes) {
      for (const issue of group[type] ?? []) {
        const packageIssue = ["dependencies", "devDependencies", "optionalPeerDependencies", "unlisted", "binaries", "unresolved"].includes(type);
        parsed.push({
          type,
          path: packageIssue ? pkg + "/package.json" : pkg + "/" + (type === "files" ? issue.name : group.file),
          ...(issue.name && type !== "files" ? { extra: issue.name } : {}),
        });
      }
    }
  }
  return parsed;
}

export async function run({ root }) {
  const violations = [];
  const details = [];
  for (const pkg of ["api", "web"]) {
    const bin = join(root, "node_modules/knip/bin/knip.js");
    const result = await execute("node", [bin, "--reporter", "json", "--no-progress"], { cwd: join(root, pkg) });
    let report;
    try { report = JSON.parse(result.stdout); }
    catch { violations.push({ id: "G10", arquivo: `${pkg}/knip.json`, detalhe: `knip saiu com ${result.code}: ${result.stderr || result.stdout}` }); continue; }
    const parsed = parseKnipReport(pkg, report);
    for (const issue of parsed) {
      violations.push({ id: "G10", arquivo: relativePath(issue.path), ...(issue.extra ? { extra: issue.extra } : {}) });
      details.push(issue.type + ": " + issue.path + (issue.extra ? " " + issue.extra : ""));
    }
    if (result.code && !parsed.length) violations.push({ id: "G10", arquivo: pkg + "/knip.json", detalhe: "knip saiu com código " + result.code });
  }
  return { id: "G10", titulo: "código morto e dependências sem uso", violacoes: violations, detalhe: details.join("\n") };
}
