import { fileURLToPath } from "node:url";
import { dirname, relative, resolve, sep } from "node:path";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
export function relativePath(path) {
  return relative(root, resolve(root, path)).split(sep).join("/") || ".";
}
