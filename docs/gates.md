# Gates de qualidade

`npm run gates` executa G1–G13, coleta os resultados mesmo quando uma regra falha e imprime uma linha `ID arquivo` por violação. A correção deve remover a causa; não acrescente supressões nem exclua arquivos da análise.

| Regra | Ferramenta | Configuração | Correção esperada |
| --- | --- | --- | --- |
| G1 — tipos em API e web | `tsc --noEmit` | `api/tsconfig.json`, `web/tsconfig.json` | Corrigir os tipos no arquivo apontado. |
| G2 — lint, sem warnings, `any` ou código sem uso | ESLint | `eslint.config.mjs` | Remover variável/import sem uso e `any`; corrigir todos os avisos. |
| G3 — testes unitários da API | Vitest | `api/vitest.config.mts` | Corrigir o teste sem depender de banco ou `.env`. |
| G4 — HTTP sem repositórios/Prisma | dependency-cruiser e coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` | HTTP deve chamar serviços; serviços acessam contratos de repositório. |
| G5 — ambiente somente em config | coletor AST | `scripts/gates/checks/fonte.mjs` | Ler ambiente em `api/src/config/` ou `web/src/config/`. |
| G6 — serviços sem HTTP | dependency-cruiser e coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` | Remover Express, Multer e imports da camada HTTP dos serviços. |
| G7 — OpenAI só em integrações | dependency-cruiser e coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` | Manter o pacote `openai` em `api/src/integrations/`. |
| G8 — web sem imports da API | dependency-cruiser e coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` | Manter no front os tipos e contratos que ele usa. |
| G9 — sem ciclos de import | dependency-cruiser e coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` | Extrair contratos compartilhados para quebrar o ciclo. |
| G10 — sem código ou dependência morta | Knip por pacote | `api/knip.json`, `web/knip.json` | Remover arquivo/export/dependência ou conectá-lo a uma entrada real. |
| G11 — Prisma só em repositórios (regra própria) | dependency-cruiser e coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` | Seed e worker usam os repositórios compartilhados. |
| G12 — sem endereço ou pasta local fixa (regra própria) | coletor AST | `scripts/gates/checks/fonte.mjs` | Usar configuração por cópia para URL, porta, CORS e anexos. |
| G13 — instruções válidas (regra própria) | verificador local | `scripts/gates/checks/g13-agents.mjs` | Corrigir caminhos/comandos ou manter `AGENTS.md` com até 60 linhas. |

G11 protege a fronteira de persistência: a seed e o worker já precisaram deixar de criar clientes Prisma próprios para respeitar o isolamento de camadas. G12 protege a execução de worktrees simultâneas: endereço fixo na API ou no front fazia uma cópia conversar com a outra ou compartilhar anexos. G13 evita repetir a documentação obsoleta que orientava comandos e caminhos inexistentes.

O coletor AST complementa as regras de import para reconhecer formas como `import type`, `require`, `import()` e `typeof import()`. `tsPreCompilationDeps: true` em `.dependency-cruiser.cjs` preserva imports apenas de tipo. A variação `npm run gates:exemplos -- --variacoes` verifica essas formas além dos casos do kit.

Dependency-cruiser recebe explicitamente `api/src`, `api/prisma`, `api/test`, `web/src` e `web/vite.config.ts`. `node_modules` participa da resolução de alvos como `@prisma/client` e `openai`, mas `doNotFollow` impede percorrer o conteúdo dos pacotes. O coletor AST analisa fontes de `api/src` e `web/src`; por isso G11 também precisa do grafo para identificar imports fora de `api/src`, como `api/prisma/seed.ts`.

## Auditoria de escopo

- `git grep -n -E "eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck" -- api/src web/src` não encontrou supressões.
- ESLint ignora somente `node_modules/` e `dist/`; dependency-cruiser exclui somente dist/; node_modules permanece no grafo, sem ser seguido. Nenhum deles remove arquivos de `api/src/` ou `web/src/`.
- `api/knip.json` e `web/knip.json` declaram entradas e projetos que incluem o código-fonte completo; não usam `ignore`, `ignoreExportsUsedInFile` nem `ignoreDependencies`.
- Os dois `tsconfig.json` incluem as pastas `src`; o Vitest inclui `src/**/*.test.ts`, como exige o contrato.
- Apenas G5 deixa de aplicar sua verificação em `api/src/config/` e `web/src/config/`, onde a leitura de ambiente é centralizada. G12 também verifica essas pastas e seus testes, para barrar defaults locais que possam misturar cópias.

## Execução

`npm run test:harness` executa testes unitários do harness sem banco. O teste de reservas injeta portas iniciais altas, fora das faixas usadas pelas cópias; pode rodar com outras cópias do Balcão no ar.

Suba o ambiente com `npm run up`, confirme `npm run gates` verde e mantenha o Git limpo antes de rodar o kit do repositório base:

```sh
bash kit-gates/verificar.sh . "npm run gates"
```

Os exemplos próprios precisam ser aplicados a partir de uma árvore limpa. `npm run gates:exemplos` verifica G11, G12 e G13; `npm run gates:exemplos -- --variacoes` verifica formas adicionais para G1–G10. O executor desfaz cada plantio e exige uma linha final que contenha o ID e o arquivo citado no manifesto.

Para testar o hook num clone descartável, configure a identidade Git local antes de tentar os commits de prova:

```sh
git config user.name "Teste do hook"
git config user.email "teste-do-hook@example.invalid"
```

Essas configurações ficam só no clone. O hook chama `scripts/gates/run.mjs --only G1,G2,G4,G5,G6,G7,G8,G9,G11,G12`; portanto, um erro de tipo e um erro de lint bloqueiam o commit antes de gravá-lo.
