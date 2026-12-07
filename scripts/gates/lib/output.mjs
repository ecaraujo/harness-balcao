const validOnly = /^G(?:[1-9]|1[0-3])(?:,G(?:[1-9]|1[0-3]))*$/;

export function parseOnly(args) {
  if (!args.length) return null;
  if (args.length !== 2 || args[0] !== '--only' || !validOnly.test(args[1])) throw new Error('Uso: npm run gates [-- --only G1,G2,...,G13]');
  return new Set(args[1].split(','));
}

export function formatViolations(results, only = null) {
  const lines = new Map();
  for (const result of results) for (const item of result.violacoes ?? []) {
    if (only && !only.has(item.id)) continue;
    const line = item.id + ' ' + item.arquivo + (item.extra ? ' ' + item.extra : '');
    lines.set(line, line);
  }
  return [...lines.keys()].sort((a, b) => {
    const idA = Number(a.match(/^G(\d+)/)[1]);
    const idB = Number(b.match(/^G(\d+)/)[1]);
    return idA - idB || a.localeCompare(b);
  });
}
