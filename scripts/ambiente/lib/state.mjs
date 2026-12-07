import { createHash } from "node:crypto";
import { basename, dirname, resolve } from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";

export function identity(root) {
  const absolute = resolve(root);
  const name = basename(absolute).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "balcao";
  const hash = createHash("sha1").update(absolute).digest("hex").slice(0, 8);
  const slug = `${name}-${hash}`;
  return { slug, composeProject: `balcao-${slug}`.replace(/[^a-z0-9_-]/g, "-"), root: absolute };
}

export async function readState(file) {
  try { return JSON.parse(await readFile(file, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

export async function writeState(file, state) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(state, null, 2)}\n`);
}
