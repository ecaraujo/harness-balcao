# Proposal

## Why

O Balcão funciona, mas não aguenta agentes trabalhando em paralelo: duas cópias (worktrees) não sobem juntas (portas, banco, CORS, anexos e URL da API fixos), o README exige seis passos em três terminais, a seed quebra na segunda subida, o CLAUDE.md manda rodar comandos e abrir caminhos que não existem, e o código ensina padrões errados (rota falando com Prisma, serviço que conhece Express, `process.env` espalhado, ciclo de import, código morto). Precisamos instalar um **harness** — scripts, gates mecânicos, hook e documentação enxuta — para que qualquer agente suba o ambiente, mexa no código e prove que não quebrou nada, sem ninguém do lado. A fonte de verdade de tudo é o `ENUNCIADO.md` na raiz.

## What Changes

Na ordem do enunciado (Requisitos 1 → 2 → 3 → 4), sem mudar o comportamento da API:

- **Ambiente (Req. 1)**: um comando `npm run up` na raiz sobe Postgres (container próprio da cópia), instala dependências respeitando os lockfiles, gera o Prisma Client, aplica migrations, roda uma seed **idempotente**, sobe API, worker e front em segundo plano e imprime endereços da API e do front, banco e pasta de anexos daquela cópia. `npm run down` derruba só o que a subida daquela cópia iniciou. Portas, banco, pasta de anexos, worker, CORS e URL da API passam a ser **por cópia**; a IA continua `fake` por padrão.
- **Gates (Req. 2)**: um comando `npm run gates` roda todas as verificações (G1–G10 do enunciado + regras próprias G11, G12 e G13), não para na primeira falha e termina com uma lista `<ID> <arquivo>` (dependência sem uso traz também o nome dela), saindo com código ≠ 0 se algo falhar. O código legado é **refatorado** até passar (sem supressões e sem exclusões de arquivo): composição das dependências fora de `http/`, erros de domínio fora de `http/`, configuração centralizada em `api/src/config/` e `web/src/config/`, ciclo removido, código e dependências mortos removidos, tipos do front desacoplados de `api/`.
- **Hook (Req. 2)**: `pre-commit` versionado em `.githooks/` que roda no mínimo G1 (tipos) e G2 (lint) e bloqueia o commit; ativado automaticamente pelo `npm run up` (`core.hooksPath`).
- **Exemplos das regras próprias (Req. 2)**: violações versionadas fora de `api/src` e `web/src`, aplicáveis por um comando documentado, que fazem os gates falharem.
- **Documentação (Req. 3)**: `AGENTS.md` na raiz (≤ 60 linhas, índice com progressive disclosure), `CLAUDE.md` reduzido a um ponteiro para o `AGENTS.md`, detalhes em `docs/`, README reescrito para humanos com as seções exigidas.
- **Registro de incidentes (Req. 4)**: `docs/incidentes.md` com pelo menos três erros reais dos agentes usados, cada um com a mudança no harness e o hash do commit que a introduziu.
- **BREAKING (somente para fluxo de desenvolvimento, não para a API)**: o README/CLAUDE.md antigos e o fluxo de seis passos deixam de valer; `api/.env` passa a ser gerado pela subida; dependências sem uso (`lodash` na API, `axios` no front) e código morto são removidos.

## Capabilities

### New Capabilities
- `ambiente-local`: subida e derrubada do Balcão por cópia do repositório (um comando cada), isolamento de portas/banco/anexos/worker entre worktrees, seed idempotente, IA fake por padrão e ativação do hook.
- `gates-qualidade`: comando único de gates com as invariantes G1–G10, as regras próprias, formato de saída por violação, código de saída, ausência de supressões/exclusões, exemplos versionados de violação e o hook de pre-commit.
- `documentacao-agentes`: AGENTS.md como índice verificável (≤ 60 linhas, comandos e caminhos existentes), CLAUDE.md apontando para ele, README para humanos com as seções exigidas e detalhamento em `docs/`.
- `registro-incidentes`: registro versionado de erros reais de agentes, cada um ligado a uma mudança no harness e ao hash do commit correspondente.
- `contrato-api`: preservação exata do comportamento HTTP da API (rotas, corpos, status, códigos de erro), das contas da seed, da triagem fake e do worker como processo separado, verificada pela suíte caixa-preta do repositório base.

### Modified Capabilities
- (nenhuma — `openspec/specs/` está vazio)

## Impact

- **Código da API** (`api/src/**`): refatoração extensa em `http/` (rotas viram fábricas que recebem serviços), `services/` (sem Express/multer/http; erros de domínio), `repositories/` (novos métodos para health, stats, triagem), `config/` (todas as variáveis), `integrations/` (único lugar do `openai`), `jobs/triage-worker.ts` (usa config/serviço), `main.ts` (raiz de composição). Remoção de `api/src/utils/legacy-sla.ts` e de exports mortos.
- **Front** (`web/src/**`): `web/src/config/` com a URL da API; tipos locais em vez de importar de `api/`; remoção de código e dependência mortos; `web/vite.config.ts` com porta por cópia.
- **Banco/seed**: `api/prisma/seed.ts` idempotente (upsert); nenhuma migration nova.
- **Infra local**: `docker-compose.yml` com porta parametrizada e healthcheck; projeto Compose por cópia.
- **Novos arquivos**: `package.json`/`package-lock.json` na raiz (ferramentas de gate e scripts `up`/`down`/`gates`), `scripts/**`, `.githooks/pre-commit`, `eslint.config.mjs`, `.dependency-cruiser.cjs`, `api/knip.json`, `web/knip.json`, `.gitattributes`, `AGENTS.md`, `docs/**`, exemplos de violação das regras próprias.
- **Dependências**: removidas `lodash` (api) e `axios` (web); adicionadas só ferramentas de desenvolvimento (ESLint + typescript-eslint, dependency-cruiser, knip, typescript na raiz).
- **API HTTP**: nenhuma mudança observável. A suíte `blackbox/` do repositório base é o contrato.
