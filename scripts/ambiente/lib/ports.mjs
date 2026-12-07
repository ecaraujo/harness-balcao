import net from "node:net";

export function isAvailable(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.listen(port, host, () => server.close(() => resolve(true)));
  });
}

export async function isPortFree(port) {
  return (await isAvailable(port, "0.0.0.0")) && (await isAvailable(port, "127.0.0.1"));
}

export async function allocatePorts(existing, reserved = new Set(), ownUsed = new Set(), bases = { api: 4000, web: 5173, db: 5432 }) {
  const result = {};
  for (const name of ["api", "web", "db"]) {
    const old = existing?.[name];
    if (Number.isInteger(old) && !reserved.has(old) && !Object.values(result).includes(old) && (ownUsed.has(name) || await isPortFree(old))) {
      result[name] = old;
      continue;
    }
    let port = bases[name];
    while (port <= bases[name] + 200 && (reserved.has(port) || Object.values(result).includes(port) || !(await isPortFree(port)))) port++;
    if (port > bases[name] + 200) throw new Error(`Nenhuma porta livre para ${name} entre ${bases[name]} e ${bases[name] + 200}`);
    result[name] = port;
  }
  return result;
}
