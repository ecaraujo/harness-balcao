import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative, resolve, sep } from "node:path";
import ts from "typescript";

const sourceExtensions = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"]);
const fixedAddress = /\blocalhost\b|127\.0\.0\.1|0\.0\.0\.0|(^|[^\w.])\/tmp\/|:\/\/[^\s/'"`]+:\d{2,5}/i;
const importIds = ["G4", "G6", "G7", "G8", "G9", "G11"];

async function sourceFiles(root, folder) {
  const result = [];
  async function visit(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const target = join(path, entry.name);
      if (entry.isDirectory()) await visit(target);
      else if (sourceExtensions.has(extname(entry.name))) result.push(target);
    }
  }
  await visit(join(root, folder));
  return result;
}

function isProcessLike(node) {
  if (ts.isIdentifier(node) && node.text === "process") return true;
  if (ts.isPropertyAccessExpression(node)) {
    return node.name.text === "process" && (ts.isIdentifier(node.expression) && ["global", "globalThis"].includes(node.expression.text));
  }
  if (ts.isElementAccessExpression(node)) {
    const key = node.argumentExpression;
    return key && ts.isStringLiteralLike(key) && key.text === "process" && ts.isIdentifier(node.expression) && node.expression.text === "globalThis";
  }
  return false;
}

function propertyName(node) {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (ts.isElementAccessExpression(node)) return node.argumentExpression && ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : null;
  return null;
}

function resolveLocal(from, specifier) {
  if (!specifier.startsWith(".")) return null;
  const base = resolve(join(from, ".."), specifier);
  const options = [base, ...[...sourceExtensions].map((ext) => `${base}${ext}`), ...[...sourceExtensions].map((ext) => join(base, `index${ext}`))];
  return options.find((candidate) => sourceExtensions.has(extname(candidate)));
}

export async function scanSource({ root }) {
  const files = [...await sourceFiles(root, "api/src"), ...await sourceFiles(root, "web/src")];
  const violations = [];
  const detail = [];
  const graphs = new Map(files.map((file) => [file, new Set()]));
  const add = (id, file, node, message) => {
    const rel = relative(root, file).split(sep).join("/");
    violations.push({ id, arquivo: rel, detalhe: message });
    detail.push(`${id} ${rel}:${node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1} ${message}`);
  };
  for (const file of files) {
    const rel = relative(root, file).split(sep).join("/");
    const sourceText = await readFile(file, "utf8");
    const scriptKind = file.endsWith(".tsx") || file.endsWith(".jsx") ? ts.ScriptKind.TSX : file.endsWith(".js") || file.endsWith(".mjs") || file.endsWith(".cjs") ? ts.ScriptKind.JS : ts.ScriptKind.TS;
    const source = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true, scriptKind);
    const api = rel.startsWith("api/src/");
    const allowedConfig = api ? rel.startsWith("api/src/config/") : rel.startsWith("web/src/config/");
    const local = [];
    const importedProcess = [];
    function visit(node) {
      if (!allowedConfig && ts.isPropertyAccessExpression(node) && node.name.text === "env" && isProcessLike(node.expression)) add("G5", file, node, "process.env fora da pasta config");
      if (!allowedConfig && ts.isElementAccessExpression(node) && (propertyName(node) === "env" || propertyName(node) === null) && isProcessLike(node.expression)) add("G5", file, node, "acesso a process.env fora da pasta config");
      if (!allowedConfig && ts.isVariableDeclaration(node) && node.initializer && isProcessLike(node.initializer)) add("G5", file, node, "alias de process fora da pasta config");
      if (!allowedConfig && ts.isVariableDeclaration(node) && node.initializer && isProcessLike(node.initializer) && ts.isObjectBindingPattern(node.name) && node.name.elements.some((element) => element.dotDotDotToken || ts.isIdentifier(element.name) && element.name.text === "env")) add("G5", file, node, "desestruturação de process.env fora da pasta config");
      if (!allowedConfig && ts.isIdentifier(node) && node.text === "process" && !isProcessLike(node.parent) && !ts.isPropertyAccessExpression(node.parent) && !ts.isElementAccessExpression(node.parent) && !ts.isVariableDeclaration(node.parent)) add("G5", file, node, "uso de process fora da pasta config");
      if (!allowedConfig && ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && ["process", "node:process"].includes(node.moduleSpecifier.text)) importedProcess.push(node);
      if (!allowedConfig && ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && ts.isStringLiteral(node.moduleReference.expression) && ["process", "node:process"].includes(node.moduleReference.expression.text)) importedProcess.push(node);

      if (!allowedConfig && !api && node.kind === ts.SyntaxKind.MetaProperty && node.keywordToken === ts.SyntaxKind.ImportKeyword && node.name.text === "meta") {
        const parent = node.parent;
        const allowed = ts.isPropertyAccessExpression(parent) && parent.expression === node && ["url", "hot", "glob", "resolve", "dirname", "filename"].includes(parent.name.text);
        if (!allowed) add("G5", file, node, "import.meta fora de web/src/config/");
      }
      if (!allowedConfig && ts.isStringLiteralLike(node) && fixedAddress.test(node.text)) add("G12", file, node, "endereço ou caminho local fixo");
      if (!allowedConfig && ts.isTemplateExpression(node)) {
        for (const segment of [node.head, ...node.templateSpans.map((span) => span.literal)]) if (fixedAddress.test(segment.text)) add("G12", file, segment, "endereço ou caminho local fixo em template");
      }
      if (!allowedConfig && ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "listen" && node.arguments[0] && ts.isNumericLiteral(node.arguments[0])) add("G12", file, node.arguments[0], "porta fixa em listen");

      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        const spec = node.moduleSpecifier;
        if (spec && ts.isStringLiteralLike(spec)) local.push({ specifier: spec.text, node: spec });
      }
      if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && node.moduleReference.expression && ts.isStringLiteralLike(node.moduleReference.expression)) local.push({ specifier: node.moduleReference.expression.text, node: node.moduleReference.expression });
      if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || ts.isIdentifier(node.expression) && node.expression.text === "require") && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) local.push({ specifier: node.arguments[0].text, node: node.arguments[0] });
      if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteralLike(node.argument.literal)) local.push({ specifier: node.argument.literal.text, node: node.argument.literal });
      ts.forEachChild(node, visit);
    }
    visit(source);
    for (const node of importedProcess) add("G5", file, node, "import de process fora de api/src/config/");
    for (const { specifier, node } of local) {
      const target = resolveLocal(file, specifier);
      const targetRel = target && relative(root, target).split(sep).join("/");
      const packageName = specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0];
      if (api && rel.startsWith("api/src/http/") && (["@prisma/client", ".prisma/client"].includes(packageName) || targetRel?.startsWith("api/src/repositories/"))) add("G4", file, node, "importa acesso a banco em http");
      if (api && rel.startsWith("api/src/services/") && (targetRel?.startsWith("api/src/http/") || ["express", "express-serve-static-core", "multer", "@types/express", "@types/multer"].includes(packageName))) add("G6", file, node, "serviço importa dependência HTTP");
      if (packageName === "openai" && !rel.startsWith("api/src/integrations/")) add("G7", file, node, "openai fora de api/src/integrations/");
      if (rel.startsWith("web/") && (specifier.startsWith("api/") || targetRel?.startsWith("api/"))) add("G8", file, node, "front importa arquivo da API");
      if (api && !rel.startsWith("api/src/repositories/") && ["@prisma/client", ".prisma/client"].includes(packageName)) add("G11", file, node, "@prisma/client fora de repositories");
      if (target && graphs.has(file) && graphs.has(target)) graphs.get(file).add(target);
    }
  }

  const visiting = [];
  const visited = new Set();
  const cycles = new Set();
  function walk(file) {
    const current = visiting.indexOf(file);
    if (current >= 0) {
      for (const cycleFile of visiting.slice(current)) cycles.add(cycleFile);
      return;
    }
    if (visited.has(file)) return;
    visiting.push(file);
    for (const target of graphs.get(file) ?? []) walk(target);
    visiting.pop();
    visited.add(file);
  }
  for (const file of graphs.keys()) walk(file);
  for (const file of cycles) violations.push({ id: "G9", arquivo: relative(root, file).split(sep).join("/"), detalhe: "módulo participa de import circular" });
  return { violations, detail };
}

export async function run(ctx) {
  const { violations, detail } = await scanSource(ctx);
  const sourceViolations = violations.filter((item) => ["G5", "G12"].includes(item.id));
  const sourceDetails = detail.filter((line) => /G5|G12/.test(line));
  return [
    { id: "G5", titulo: "ambiente por config", violacoes: sourceViolations.filter((item) => item.id === "G5"), detalhe: sourceDetails.join("\n") },
    { id: "G12", titulo: "sem endereços fixos", violacoes: sourceViolations.filter((item) => item.id === "G12"), detalhe: sourceDetails.join("\n") },
    ...importIds.map((id) => ({ id, titulo: `imports AST ${id}`, violacoes: violations.filter((item) => item.id === id), detalhe: "Complemento AST para imports que ferramentas de grafo não encontrarem." })),
  ];
}
