module.exports = {
  forbidden: [
    {
      name: "G4-http-sem-banco",
      severity: "error",
      from: { path: "^api/src/http/" },
      to: { path: ["^api/src/repositories/", "(^|/)node_modules/(@prisma/client|\\.prisma/client)(/|$)", "^(@prisma/client|\\.prisma/client)(/|$)"] },
    },
    {
      name: "G6-servico-sem-http",
      severity: "error",
      from: { path: "^api/src/services/" },
      to: { path: ["^api/src/http/", "(^|/)node_modules/(@types/)?(express|express-serve-static-core|multer)(/|$)", "^(express|multer)(/|$)"] },
    },
    {
      name: "G7-openai-so-em-integrations",
      severity: "error",
      from: { path: "^(api|web)/", pathNot: "^api/src/integrations/" },
      to: { path: ["(^|/)node_modules/openai(/|$)", "^openai(/|$)"] },
    },
    { name: "G8-front-sem-api", severity: "error", from: { path: "^web/" }, to: { path: "^api/" } },
    { name: "G9-sem-ciclo", severity: "error", from: { path: "^(api|web)/src/" }, to: { circular: true } },
    {
      name: "G11-prisma-so-em-repositories",
      severity: "error",
      from: { path: "^api/", pathNot: "^api/src/repositories/" },
      to: { path: ["(^|/)node_modules/(@prisma/client|\\.prisma/client)(/|$)", "^(@prisma/client|\\.prisma/client)(/|$)"] },
    },
  ],
  options: {
    tsPreCompilationDeps: true,
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(node_modules|dist)/" },
    enhancedResolveOptions: {
      extensions: [".ts", ".tsx", ".d.ts", ".mts", ".cts", ".js", ".mjs", ".cjs", ".json"],
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
    moduleSystems: ["es6", "cjs", "tsd"],
  },
};
