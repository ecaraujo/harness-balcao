# Design

> Fonte de verdade: `ENUNCIADO.md` (raiz). Motivação em `proposal.md`; requisitos observáveis em `specs/*/spec.md`.
> Este documento é escrito para o agente implementador (Codex). Ele diz **como** fazer, com nomes de arquivo, formatos e armadilhas já mapeadas no código atual. Onde o design e o ENUNCIADO divergirem, vale o ENUNCIADO — registre a divergência no PR/commit.

## Context

Estado atual observado (commit `e515681`):

| Problema | Onde | Regra/requisito afetado |
|---|---|---|
| CORS fixo `http://localhost:5173` | `api/src/http/app.ts` | Req. 1 (isolamento), G12 |
| Porta do Vite fixa 5173 | `web/vite.config.ts` | Req. 1 |
| Postgres fixo na 5432, mesmo nome de projeto Compose por pasta | `docker-compose.yml` | Req. 1 |
| Anexos em `/tmp/balcao/uploads` (compartilhado entre cópias) | `api/.env.example`, `attachment-service.ts` | Req. 1, G5, G12 |
| URL da API com fallback `http://localhost:4000` em 3 lugares | `web/src/api/client.ts`, `web/src/api/tickets.ts`, `web/src/pages/TicketDetailPage.tsx` | G5, G12 |
| Seed com `create` (quebra na 2ª execução: unique e-mail) | `api/prisma/seed.ts` | Req. 1 |
| Seed e worker criam `PrismaClient` próprio | `api/prisma/seed.ts`, `api/src/jobs/triage-worker.ts` | G11 (própria), G5 |
| Rotas importam repositórios / prisma | `http/routes/{health,stats,auth,tickets,attachments}.ts` | G4 |
| `openai` e `process.env` na rota | `http/routes/tickets.ts` (suggest-reply) | G5, G7 |
| `process.env` fora de config | `main.ts`, `http/middlewares/auth.ts`, `services/attachment-service.ts`, `integrations/ai-client.ts`, `jobs/triage-worker.ts` | G5 |
| Serviços importam `express` (tipo) e `../http/errors` | `services/attachment-service.ts`, `services/ticket-service.ts`, `services/attachment-service.test.ts`, `services/ticket-service.test.ts` | G6 |
| Ciclo `ticket-service ↔ notification-service` (`formatTicketRef`) | `api/src/services/` | G9 |
| Front importa tipos de `api/src/domain/ticket` | `web/src/api/tickets.ts`, `web/src/pages/TicketDetailPage.tsx` | G8 |
| Código morto: `utils/legacy-sla.ts`, `calculateSlaDeadline`, `SLA_HOURS`, `PAGE_SIZE` exportado, `toTicketJson` exportado, `suggestReply` não usado (rota duplica), `formatCurrency` no front, exports de tipo não importados | vários | G10 |
| Dependências sem uso: `lodash` (api), `axios` (web) | `package.json` | G10 |
| `any` explícito e `catch (err)` sem uso em vários arquivos (inclusive testes) | api e web | G2 |
| CLAUDE.md cita `api/src/controllers/`, `api/tests/`, `npm run migrate`, `web/src/store/`, axios… nada disso existe | `CLAUDE.md` | Req. 3, G13 |

Restrições duras (ENUNCIADO, "O que não pode mudar"): API HTTP idêntica (rotas, corpos, status, códigos de erro, **ordem das verificações**), contas da seed, IA fake por padrão, pastas e entradas fixas, stack Express/Prisma/Postgres/React/Vite, worker como processo separado. A máquina do avaliador tem **só** Linux/macOS + Docker + Git + Node.js LTS: os scripts só podem depender disso (bash POSIX e Node sem pacotes para o `up`/`down`).

## Goals / Non-Goals

**Goals:**
- `npm run up` / `npm run down` / `npm run gates` na raiz, funcionando de clone limpo, em worktrees simultâneas.
- Gates determinísticos, uma linha `<ID> <arquivo>` por violação, sem parar na primeira falha, robustos a variações das violações do kit.
- Código legado corrigido (não escondido) até os gates passarem; API byte-a-byte equivalente nas respostas.
- Harness autoexplicativo: cada falha de gate diz como corrigir; AGENTS.md curto e verificado por gate (G13).

**Non-Goals:**
- Features novas, mudança de comportamento HTTP ou do front (mesmo "bugs").
- CI/deploy, IA real, testes de integração como critério, qualidade visual.
- Trocar ORM/framework; npm workspaces (não converter `api/` e `web/` em workspaces — os lockfiles continuam independentes).
- Suporte a Windows nativo nos scripts (o alvo é Linux/macOS; no Windows, WSL).

## Decisions

### D1. Ponto de entrada: `package.json` na raiz (sem workspaces)
Criar `package.json` raiz, `"private": true`, `"type": "module"`, `"engines": {"node": ">=22"}`, com scripts:

```json
{
  "up": "node scripts/ambiente/up.mjs",
  "down": "node scripts/ambiente/down.mjs",
  "gates": "node scripts/gates/run.mjs",
  "gates:exemplos": "bash scripts/gates/exemplos/aplicar.sh",
  "test:harness": "node --test scripts/"
}
```

e `devDependencies` só com ferramentas de gate: `eslint`, `@eslint/js`, `typescript-eslint`, `globals`, `dependency-cruiser`, `knip`, `typescript` (mesma major/minor da API, 5.9). Commitar `package-lock.json` da raiz.
- `up.mjs` e `down.mjs` usam **apenas módulos nativos do Node** (rodam antes de qualquer `npm ci`).
- Instalação sempre com `npm ci --no-audit --no-fund` (respeita o lockfile; é a "dica final" do ENUNCIADO sobre o npm reescrever metadados). Nunca `npm install` nos scripts.
- Alternativa rejeitada: npm workspaces — mudaria o layout de `node_modules`/lockfiles da API e do front e arrisca o `npm ci` do avaliador.
- Alternativa rejeitada: `Makefile` — `make` não está garantido na máquina do avaliador.

### D2. Identidade e estado de cada cópia
- Raiz da cópia = `git rev-parse --show-toplevel` (cada worktree tem a sua).
- `slug` = `<basename da raiz sanitizado [a-z0-9-]>-<8 primeiros hex do sha1 do caminho absoluto>`.
- Projeto Compose = `balcao-<slug>` (minúsculas; só `[a-z0-9_-]`).
- Estado em `<raiz>/.balcao/` (adicionar ao `.gitignore`):
  - `.balcao/estado.json` → `{ slug, composeProject, ports: { api, web, db }, dbName, uploadsDir, pids: { api, worker, web } }`
  - `.balcao/logs/{api,worker,web}.log`
  - `.balcao/uploads/` (pasta de anexos da cópia, caminho **absoluto** no env)
  - `.balcao/stamps/<pacote>.sha256` (hash do `package-lock.json` instalado, para pular `npm ci` quando nada mudou)

### D3. Alocação de portas
- Bases: API 4000, front 5173, banco 5432; incrementa de 1 até achar porta livre (limite +200).
- "Livre" = consegue `net.createServer().listen(porta, '0.0.0.0')` **e** `listen(porta, '127.0.0.1')` (o Docker publica em 0.0.0.0; o Vite em localhost).
- Portas reservadas por outras cópias: ler `git worktree list --porcelain`, abrir `<worktree>/.balcao/estado.json` de cada outra worktree e evitar as portas dela, mesmo se a outra cópia estiver derrubada (evita colisão na próxima subida dela).
- Re-subida: reaproveitar as portas de `estado.json`. Para cada porta: se o processo/container da própria cópia está usando, mantém; se está livre, mantém; se ficou ocupada por terceiros, realoca e marca que os processos Node precisam reiniciar.
- As três portas precisam ser distintas entre si.

### D4. Postgres por cópia (Docker Compose com projeto por cópia)
`docker-compose.yml`:
```yaml
services:
  db:
    image: postgres:16
    environment: { POSTGRES_USER: balcao, POSTGRES_PASSWORD: balcao, POSTGRES_DB: balcao }
    ports: ["${BALCAO_DB_PORT:-5432}:5432"]
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U balcao -d balcao"]
      interval: 2s
      timeout: 3s
      retries: 30
volumes:
  pgdata:
```
- Sem `container_name` (o nome vem do projeto). Subida: `docker compose -p <proj> -f <raiz>/docker-compose.yml up -d --wait` com `BALCAO_DB_PORT` no env do processo. Volume nomeado fica `<proj>_pgdata` — isolado por cópia.
- Derrubada: `docker compose -p <proj> -f … down` (remove container e rede; mantém o volume, então a re-subida reaproveita dados e a seed idempotente não duplica).
- O "banco" informado = `postgresql://balcao:balcao@localhost:<db>/balcao` + `projeto Docker: <proj>`.
- Alternativa rejeitada: um Postgres compartilhado com uma base por cópia — a derrubada de uma cópia não poderia parar o Postgres (é da outra também) e criar/descobrir bases exigiria `psql` no host ou exec no container de outra cópia.

### D5. Arquivos de ambiente gerados
O `up` (re)gera a cada execução, com cabeçalho `# Gerado por npm run up. Não edite: mude via variáveis de ambiente do npm run up.`:
- `api/.env`:
  ```
  DATABASE_URL=postgresql://balcao:balcao@localhost:<db>/balcao
  DATABASE_URL_TEST=postgresql://balcao:balcao@localhost:<db>/balcao_test
  JWT_SECRET=dev-secret
  AI_MODE=<${AI_MODE:-fake}>
  OPENAI_API_KEY=<${OPENAI_API_KEY:-}>
  UPLOAD_DIR=<raiz>/.balcao/uploads
  PORT=<api>
  CORS_ORIGIN=http://localhost:<web>
  TRIAGE_INTERVAL_MS=2000
  ```
  (`AI_MODE`/`OPENAI_API_KEY` só mudam se a pessoa exportar essas variáveis antes do `npm run up`; padrão `fake`.)
- `web/.env.local` (já ignorado por padrão? **não** — adicionar `web/.env.local` e `*.local` ao `.gitignore`): `VITE_API_URL=http://localhost:<api>`.
- O processo do Vite recebe `WEB_PORT=<web>` no env; `web/vite.config.ts` lê `process.env.WEB_PORT` (fora de `web/src`, então não é G5) com fallback 5173 e `strictPort: true`.
- Atualizar `api/.env.example` com as novas chaves (`CORS_ORIGIN`) e comentário dizendo que o `npm run up` gera o `.env`.

### D6. Processos Node em segundo plano, por grupo
- `up.mjs` sobe com `child_process.spawn(cmd, args, { cwd, env, detached: true, stdio: ['ignore', fdLog, fdLog] })` + `unref()`:
  - API: `npm run dev` em `api/` (tsx watch, `--env-file=.env`)
  - worker: `npm run worker` em `api/`
  - front: `npm run dev` em `web/` com `WEB_PORT`
- `detached: true` cria um novo grupo de processos (POSIX `setsid`), portável Linux/macOS sem depender do binário `setsid` (que não existe no macOS). O PID salvo é o líder do grupo.
- Derrubada: `process.kill(-pid, 'SIGTERM')`; espera até 10 s pela morte do grupo (`process.kill(-pid, 0)` lança `ESRCH`); depois `SIGKILL` no grupo. Ignorar `ESRCH`. Nunca usar `kill -9` por porta nem `pkill` por nome (afetaria outras cópias).
- Na re-subida: se o PID salvo ainda está vivo (grupo existe) e o health responde, mantém o processo; se as portas mudaram (D3) ou o processo morreu, (re)inicia só aquele serviço (ou todos os Node se a porta da API mudou, porque o front embute `VITE_API_URL` e o CORS depende da porta do front).
- Espera de saúde (timeout 90 s cada, polling 500 ms com `fetch`):
  - API: `GET http://localhost:<api>/api/health` → 200.
  - front: `GET http://localhost:<web>/` → 200.
  - worker: processo vivo após 3 s **e** linha `worker de triagem rodando` no log.
  - Em falha: imprimir `Falhou: <serviço>. Log: <caminho>` + últimas 40 linhas do log, encerrar o que esta execução iniciou e sair com código 1.

### D7. Sequência do `npm run up`
1. Verificar pré-requisitos (`node >= 22`, `npm`, `docker`, `docker compose version`, `git`) com mensagem clara se faltar algo.
2. Carregar/criar `.balcao/estado.json`, alocar portas (D3).
3. `npm ci` na raiz, em `api/` e em `web/` **só se** o hash do `package-lock.json` diferir do stamp ou `node_modules` não existir.
4. `git config core.hooksPath .githooks` (idempotente; vale para todas as worktrees do repositório, e o caminho relativo resolve na raiz de cada worktree).
5. Subir Postgres (D4) e esperar `--wait`.
6. Gerar `api/.env` e `web/.env.local` (D5); criar `.balcao/uploads/`.
7. Em `api/`: `npx prisma generate`, `npx prisma migrate deploy`, `npm run seed` (seed idempotente, D8). Todos com saída no terminal; falha → código ≠ 0.
8. Subir/reaproveitar API, worker e front (D6) e esperar saúde.
9. Imprimir o resumo (formato fixo, rótulos em português):
   ```
   Balcão no ar (cópia <slug>)
     API:     http://localhost:<api>
     Front:   http://localhost:<web>
     Banco:   postgresql://balcao:***@localhost:<db>/balcao (projeto Docker <proj>)
     Anexos:  <raiz>/.balcao/uploads
     Logs:    <raiz>/.balcao/logs
     Derrubar: npm run down
   ```
   (Mostrar a senha como `balcao` também é aceitável — é de desenvolvimento; o importante é host/porta/base/projeto.)

`npm run down`: lê `estado.json`; mata os grupos (D6); `docker compose -p <proj> down`; zera `pids` no estado (mantém as portas reservadas); imprime o que derrubou. Sem estado → "Nada a derrubar nesta cópia" e código 0.

### D8. Seed idempotente
`api/prisma/seed.ts`:
- Importa o client compartilhado `../src/repositories/prisma` (G11 proíbe `@prisma/client` fora de `api/src/repositories/`).
- Usuários: `prisma.user.upsert({ where: { email }, create: {...}, update: { name, role, passwordHash } })` — re-hash a cada execução garante que as contas sempre entram com a senha do enunciado.
- Chamados de exemplo: para cada um, `findFirst({ where: { title, customerId } })`; só cria (com as replies aninhadas) se não existir. Mesmos títulos, descrições, status, categorias, prioridades, triagem e replies de hoje.
- Mantém a linha `seed ok: …` e `process.exit(1)` em erro.

### D9. Arquitetura da API depois da refatoração (G4, G5, G6, G7, G9, G11)

```
main.ts ─────────────┐                      jobs/triage-worker.ts
   │ compõe           │                            │ compõe
   ▼                  ▼                            ▼
config/env.ts   http/app.ts (createApp)      services/triage-service.ts
                 │ rotas recebem serviços           │
                 ▼                                  ▼
           services/*  ──usa interfaces──▶ repositories/* ──▶ @prisma/client
                 │                                  ▲
                 ├──▶ integrations/ai-client.ts (único com openai)
                 └──▶ domain/* (tipos, AppError)
```

Regras de dependência (as que os gates impõem):
- `http/` → pode importar `services/`, `domain/`, `config/` (evite: prefira injeção). **Nunca** `repositories/` nem `@prisma/client`.
- `services/` → `domain/`, `repositories/` (interfaces/tipos), `integrations/`, outros serviços (sem ciclo). **Nunca** `express`, `multer`, `http/`.
- `@prisma/client` só em `repositories/`. `openai` só em `integrations/`. `process.env` só em `config/`.
- Composição (instanciar repositórios, serviços, cliente de IA, app) **só** em `main.ts` e `jobs/triage-worker.ts`. Pode-se extrair para `api/src/composition.ts` usado pelos dois se ajudar — essa pasta/arquivo novo é permitido.

Mudanças arquivo a arquivo:

1. **`api/src/domain/errors.ts`** (novo): `export class AppError extends Error { constructor(readonly status: number, readonly code: string, message: string) }`. Substitui `HttpError` em todo lugar (serviços, rotas, testes). Remover `HttpError` de `http/errors.ts`.
2. **`api/src/domain/*`**: tipos de domínio necessários aos contratos dos repositórios, sem Prisma: `User` (id, name, email, passwordHash, role, createdAt), `Reply`/`ReplyWithAuthor` (`author: { id, name, role }`), `Attachment` (id, ticketId, uploaderId, originalName, storedName, mimeType, sizeBytes, createdAt), `TicketWithDetails` (`Ticket & { replies: ReplyWithAuthor[]; attachments: Attachment[] }`), `UploadedFile` (`{ size: number; mimetype: string; originalname: string; buffer: Buffer }`). Só exporte o que for importado em outro arquivo (G10).
3. **`api/src/config/env.ts`**: único leitor de `process.env`. Exporta `parseEnv(source: NodeJS.ProcessEnv)` (pura, testável) e `config = parseEnv(process.env)`. Campos e padrões (string vazia conta como ausente, como o `||` de hoje):
   - `DATABASE_URL` (string, padrão `''` — **não** lançar na importação; os testes unitários importam módulos que dependem de config e rodam sem env), `NODE_ENV` (`development|test|production`, padrão `development`), `PORT` (number, padrão 4000), `JWT_SECRET` (padrão `dev-secret`), `AI_MODE` (`fake|openai`, padrão `fake`; valor desconhecido → `fake`, como hoje: só `=== 'openai'` liga a OpenAI), `OPENAI_API_KEY` (opcional), `UPLOAD_DIR` (padrão `/tmp/balcao/uploads`, igual a hoje), `CORS_ORIGIN` (padrão `http://localhost:5173`), `TRIAGE_INTERVAL_MS` (number, padrão 2000).
   - `repositories/prisma.ts` lança `Error('DATABASE_URL não configurada')` se vazio, preservando a falha rápida que existia.
   - Teste `api/src/config/env.test.ts`: padrões (AI_MODE `fake`, PORT 4000), string vazia vira padrão, `AI_MODE=openai` respeitado.
4. **`api/src/repositories/*`**: contratos tipados com tipos de domínio (sem `any`).
   - `ticket-repository.ts`: + `findPendingTriage(limit: number): Promise<Ticket[]>` (`where triageStatus pending, orderBy createdAt asc, take limit`), + `countBy(field: 'status' | 'category' | 'priority'): Promise<Array<{ key: string | null; count: number }>>` (via `groupBy`), `findByIdWithDetails` → `Promise<TicketWithDetails | null>`; `list` sem `any` (`Prisma.TicketWhereInput` é permitido aqui).
   - `health-repository.ts` (novo): `pingDatabase(): Promise<void>` com `prisma.$queryRaw\`SELECT 1\``.
   - Continuam exportando as instâncias (`ticketRepository` etc.) usadas por `main.ts`/worker/testes de integração; as classes `Prisma*Repository` só ficam exportadas se alguém as importar (G10).
5. **`api/src/services/`**:
   - `ticket-service.ts`: `AppError`; remover `calculateSlaDeadline`/`SLA_HOURS` (mortos); `PAGE_SIZE` não exportado; `list(user, query: { status?: unknown; page?: unknown })` mantendo semântica exata: `if (query.status)` truthy e não pertence a `TICKET_STATUSES` → 422 `Status inválido`; `page = Math.max(1, parseInt(String(query.page || '1'), 10) || 1)` (equivalente ao `parseInt` de hoje para string/array).
   - `ticket-ref.ts` (novo): `formatTicketRef` — quebra o ciclo; `notification-service.ts` e o teste importam daqui.
   - `attachment-service.ts`: construtor `(attachments, tickets, uploadDir: string)`; `upload(user: CurrentUser, ticketId: string, file: UploadedFile | undefined)`, **mesma ordem**: `getById` (404) → sem arquivo 422 `Envie o arquivo no campo file` → > 5 MB 413 `file_too_large` → tipo 415 `unsupported_type` → grava e cria. `getForDownload` igual (qualquer erro do `getById` vira 404 `Anexo não encontrado`), com `catch {}` sem variável.
   - `auth-service.ts`: + `getMe(id): Promise<SerializedUser | null>`; `serializeUser` tipado.
   - `token-service.ts` (novo): `sign(user: {id, role})` com `expiresIn: '8h'` e payload `{ sub, role }`; `verify(token): CurrentUser` (lança se inválido). Secret injetado no construtor. `jsonwebtoken` não é Express, então pode ficar em services.
   - `stats-service.ts` (novo): monta `{ byStatus, byCategory, byPriority }` a partir de `countBy`, com **as mesmas chaves e a mesma ordem de inserção** de hoje: `byStatus {open, in_progress, resolved}`, `byCategory {billing, technical, account, other, untriaged}`, `byPriority {low, medium, high, urgent, untriaged}`; `null` → `untriaged`. Tipo de retorno `Record<string, number>` por grupo. Teste unitário com repositório fake.
   - `health-service.ts` (novo, opcional — pode ser só o repositório injetado na rota via interface; a rota não pode importar o módulo de repositório, então injete um `HealthService`/função recebida em `createApp`).
   - `suggestion-service.ts` (novo) ou método em `TicketService`: **ordem exata** de hoje: papel `customer` → 403 `forbidden` `Só atendentes e admins podem pedir sugestão`; `getById` (404); busca o cliente (`users.findById`) com fallback `'cliente'`; chama `aiClient.suggestReply({ customerName, title, description })`; retorna a string. Resposta HTTP `{ suggestion }`.
   - `triage-service.ts` (novo): `runOnce()` com a lógica do worker (10 pendentes por vez, `done` com categoria/prioridade, `failed` em erro, mesmos `console.log`). Teste unitário: classifica, marca falha com `[falha-ia]`.
   - Testes existentes: trocar `HttpError` → `AppError`; remover `any` (usar tipos de domínio, `Partial<>`/objetos tipados); `attachment-service.test.ts` passa a chamar `upload(user, id, file)` e lança `AppError` sem importar `../http/errors`.
6. **`api/src/integrations/ai-client.ts`**: `createAiClient({ mode, apiKey }): AiClient` com `classifyTicket` e `suggestReply`; `classifyFake`/`suggestReplyFake` continuam exportados (usados pelos testes). Não lê `process.env`. Prompt da sugestão no modo openai: usar o de `integrations` (o ENUNCIADO permite escolher). `ai-client.test.ts`: "usa o fake por padrão" vira `createAiClient({ mode: 'fake' })` + o teste de config garante o padrão `fake`.
7. **`api/src/http/`**:
   - `errors.ts`: `asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>)`; `notFoundHandler` igual; `errorHandler(err: unknown, _req, res, _next)` com type guards: `AppError` → `{error: code, message}`; `name === 'MulterError'` → 422 `validation_error` com a mensagem do multer; `type === 'entity.parse.failed'` → 400 `bad_request` `JSON inválido`; senão `console.log('erro inesperado', err)` + 500 `internal_error` `Erro interno`.
   - `middlewares/auth.ts`: `createAuth(tokens: TokenService)` → `{ requireAuth, requireRole }`; usuário autenticado em `res.locals.user` com augmentation `declare global { namespace Express { interface Locals { user?: CurrentUser } } }` dentro do próprio módulo, e helper `currentUser(res): CurrentUser`. Mensagens iguais: 401 `unauthorized` `Token ausente` (sem header ou sem `Bearer `), 401 `Token inválido`, 403 `forbidden` `Sem permissão`. `requireRole(...roles: Role[])`.
   - `routes/*.ts`: viram fábricas `createXRoutes(deps): Router` (sem `export default`). Lógica de serialização (`toTicketJson`, `toReplyJson`) fica local à rota, sem export. Corpos de resposta idênticos (inclusive `attachments` devolvidos como o registro completo do repositório e `toTicketJson` com `toISOString()`).
   - `app.ts`: `createApp(deps: AppDeps): Express` — `cors({ origin: deps.corsOrigin })`, `express.json()`, mesmas montagens de rota e ordem (`/api/health`, `/api/auth`, `/api/tickets`, `/api/attachments`, `/api/stats`, `notFoundHandler`, `errorHandler`). `multer({ storage: memoryStorage() })` continua na rota de tickets.
8. **`api/src/main.ts`**: compõe tudo com `config` e chama `createApp(...).listen(config.PORT, …)`; log sem endereço fixo (`API rodando na porta ${config.PORT}`) — G12.
9. **`api/src/jobs/triage-worker.ts`**: compõe `TriageService(ticketRepository, createAiClient(...))`, loop `setTimeout` com `config.TRIAGE_INTERVAL_MS`, mesmos logs; `catch (err)` com `err instanceof Error ? err.message : String(err)`.
10. **Remover** `api/src/utils/legacy-sla.ts` (sem uso) e `lodash` de `api/package.json` (`npm uninstall lodash` dentro de `api/`, commitando o lockfile resultante).

### D10. Front depois da refatoração (G5, G8, G10, G12)
- `web/src/config/env.ts` (novo): `export const API_URL: string = import.meta.env.VITE_API_URL || 'http://localhost:4000'` — único `import.meta.env`.
- `web/src/api/client.ts`: usa `API_URL`; exporta `apiUrl(path)` se for útil para `uploadAttachment` e download (evita repetir a base). `ApiError` só exportado se importado em outro arquivo.
- `web/src/api/types.ts` (novo) ou tipos locais em `tickets.ts`: `TicketStatus`, `TicketCategory`, `TicketPriority`, `TriageStatus` copiados (literais idênticos) — **nada** importado de `api/`.
- `TicketDetailPage.tsx`: download usa a URL base do config/client; tipos do front.
- `catch (err: any)` → `catch (err) { setError(err instanceof Error ? err.message : String(err)) }` (mesma mensagem exibida, `ApiError` estende `Error`).
- Remover `formatCurrency` e exports de tipo não importados; remover `axios` (`npm uninstall axios` em `web/`).
- `web/vite.config.ts`: `port: Number(process.env.WEB_PORT) || 5173`, `strictPort: true`.

### D11. Gates: orquestrador próprio + ferramentas padrão
Estrutura:
```
scripts/gates/run.mjs              CLI: roda os checks, agrega, imprime, exit code
scripts/gates/lib/paths.mjs        raiz do repo, normalização para caminho relativo com "/"
scripts/gates/lib/exec.mjs         spawn com captura de stdout/stderr e exit code (nunca lança)
scripts/gates/checks/g01-tipos.mjs
scripts/gates/checks/g02-lint.mjs
scripts/gates/checks/g03-testes.mjs
scripts/gates/checks/dependencias.mjs   (G4, G6, G7, G8, G9, G11 via dependency-cruiser)
scripts/gates/checks/fonte.mjs          (G5, G12 via AST do TypeScript)
scripts/gates/checks/g10-codigo-morto.mjs (knip)
scripts/gates/checks/g13-agents.mjs
```
Contrato de cada check: `async run(ctx) → { id(s), titulo, violacoes: [{ id, arquivo, extra?, detalhe? }], erro? }`. **Um check nunca lança**: exceção ou ferramenta ausente vira violação `{ id, arquivo: '<pasta do pacote ou config>', detalhe: 'ferramenta falhou: …' }`, para o comando falhar alto.

`run.mjs`:
- Roda **todos** os checks (sequencial é suficiente; paralelizar G1/G2/G3/G10 é opcional), independentemente de falhas.
- Flag `--only G1,G2,…` (usada pelo hook). Sem flag → todos.
- Saída em três blocos, nesta ordem:
  1. Status por check: `[ok] G1 tipos` / `[falhou] G4 http sem banco (2)` — **sem caminhos de arquivo** nessas linhas.
  2. Detalhes por violação (mensagem da ferramenta, linha/coluna) e **uma dica de correção por regra** (ex.: G4: "rotas recebem serviços por injeção em createApp; acesso a dados fica em services → repositories"). Linhas de detalhe **não** repetem o ID da regra junto do caminho (o kit conta IDs nas linhas que citam o arquivo).
  3. Por último: `Violações (N):` seguido de uma linha por violação, exatamente `<ID> <arquivo>[ <extra>]`, deduplicada, ordenada por número da regra e depois arquivo. Para dependência: `G10 api/package.json left-pad`. Se N = 0: `Nenhuma violação.`
- Exit: 0 sem violações; 1 com violações; 2 erro de uso.
- Caminhos sempre relativos à raiz do repositório (a da worktree), com `/`.

**G1 — `tsc`** (de cada pacote: `api/node_modules/.bin/tsc`, `web/node_modules/.bin/tsc`): `tsc --noEmit --pretty false -p api/tsconfig.json` e idem `web/`. Regex `^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$`; caminho relativo ao cwd do tsc → normalizar para a raiz. Erro sem arquivo → `G1 <pacote>/tsconfig.json`. Exit ≠ 0 sem nada parseado → idem. O `api/tsconfig.json` já inclui `src`, `prisma`, `test` — não excluir nada.

**G2 — ESLint (flat config `eslint.config.mjs` na raiz)**, executado na raiz: `eslint --format json --max-warnings 0 api web` (saída JSON em arquivo temporário via `-o`). Cada `result` com `messages.length > 0` → `G2 <arquivo>` (inclui erros fatais de parse).
- Arquivos: `api/**/*.{ts,mts,cts,js,mjs,cjs}` e `web/**/*.{ts,tsx,js,mjs}`; `ignores` **só** `**/node_modules/**`, `**/dist/**` (nada de `api/src` ou `web/src`).
- `@eslint/js` recommended + `typescript-eslint` `configs.recommended` (sem type-checking — mais rápido e determinístico).
- Regras obrigatórias (todas `error`):
  - `@typescript-eslint/no-unused-vars`: `{ vars: 'all', args: 'after-used', argsIgnorePattern: '^_', caughtErrors: 'all', ignoreRestSiblings: false }` — **sem** `varsIgnorePattern`/`caughtErrorsIgnorePattern` (variável `_x` sem uso continua barrada; `_next` do error handler do Express é parâmetro posicional obrigatório).
  - `@typescript-eslint/no-explicit-any`: `{ fixToUnknown: false, ignoreRestArgs: false }`.
  - `@typescript-eslint/ban-ts-comment`: `{ 'ts-ignore': true, 'ts-nocheck': true, 'ts-expect-error': true, 'ts-check': false }`.
  - `@typescript-eslint/consistent-type-imports`: `{ prefer: 'type-imports' }` (deixa explícito o que é só tipo; garante que testes unitários não carreguem Prisma em tempo de execução).
  - `no-console`: **não** ativar (os logs atuais fazem parte do comportamento).
- `linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' }` — um `// eslint-disable` vira aviso e, com `--max-warnings 0`, falha o G2.
- Globals: `globals.node` para `api/**` e `web/vite.config.ts`; `globals.browser` para `web/src/**`.
- Não ativar `eslint-plugin-react-hooks` (mudaria componentes sem necessidade de nenhuma invariante).

**G3 — Vitest** em `api/`: `node_modules/.bin/vitest run --reporter=default --reporter=json --outputFile.json=<tmp>`. Os testes **não podem depender de `.env` nem de banco** (o vitest unitário não carrega `.env`; não mudar isso). Para cada `testResults[]` com `status === 'failed'` → `G3 <arquivo>`. Exit ≠ 0 sem arquivo identificado → `G3 api/vitest.config.mts`. Não alterar o `include` (`src/**/*.test.ts`).

**G4/G6/G7/G8/G9/G11 — dependency-cruiser** (`.dependency-cruiser.cjs` na raiz), rodado na raiz:
`depcruise --config .dependency-cruiser.cjs --output-type json api/src api/prisma api/test web/src web/vite.config.ts`
- `options`: `tsPreCompilationDeps: true` (**essencial**: sem isso imports só de tipo somem e G6/G8 não pegam `import type`), `doNotFollow: { path: 'node_modules' }`, `exclude: { path: '(^|/)(node_modules|dist)/' }`, `enhancedResolveOptions: { extensions: ['.ts','.tsx','.d.ts','.mts','.cts','.js','.mjs','.cjs','.json'], exportsFields: ['exports'], conditionNames: ['import','require','node','default','types'] }`, `moduleSystems: ['es6','cjs','tsd']`. Sem `tsConfig` (são dois projetos diferentes; os imports são relativos ou npm).
- Regras `forbidden` (nome começa com o ID — o mapeamento é `rule.name.split('-')[0]`), todas `severity: 'error'`:
  - `G4-http-sem-banco`: `from: { path: '^api/src/http/' }`, `to: { path: ['^api/src/repositories/', '(^|/)node_modules/(@prisma/client|\\.prisma/client)(/|$)', '^(@prisma/client|\\.prisma/client)(/|$)'] }`.
  - `G6-servico-sem-http`: `from: { path: '^api/src/services/' }`, `to: { path: ['^api/src/http/', '(^|/)node_modules/(@types/)?(express|express-serve-static-core|multer)(/|$)', '^(express|multer)(/|$)'] }`.
  - `G7-openai-so-em-integrations`: `from: { path: '^(api|web)/', pathNot: '^api/src/integrations/' }`, `to: { path: ['(^|/)node_modules/openai(/|$)', '^openai(/|$)'] }`.
  - `G8-front-sem-api`: `from: { path: '^web/' }`, `to: { path: '^api/' }`.
  - `G9-sem-ciclo`: `from: { path: '^(api|web)/src/' }`, `to: { circular: true }`.
  - `G11-prisma-so-em-repositories`: `from: { path: '^api/', pathNot: '^api/src/repositories/' }`, `to: { path: ['(^|/)node_modules/(@prisma/client|\\.prisma/client)(/|$)', '^(@prisma/client|\\.prisma/client)(/|$)'] }`.
- Cada `summary.violations[]` → `<ID> <from>`. Para G9, emitir uma linha por módulo do ciclo (`cycle[]`) ou ao menos o `from`.
- O `to.path` com `^express` etc. cobre `couldNotResolve` (pacote não instalado naquele pacote, ex.: `express` importado em `web/`).
- **Verificação obrigatória de variações** (ver D13): `import type`, `export … from`, `export * from`, `import * as`, `require()`, `import()` dinâmico, `import x = require()`, `typeof import('x')` em posição de tipo. Se o dependency-cruiser não pegar alguma, complementar em `fonte.mjs` com o coletor de imports via AST (D11-AST) emitindo o mesmo ID.

**G5 e G12 — AST do TypeScript** (`scripts/gates/checks/fonte.mjs`, usando `typescript` da raiz, `ts.createSourceFile` com `ScriptKind` pela extensão; percorre `api/src/**` e `web/src/**` com extensões `.ts .tsx .mts .cts .js .jsx .mjs .cjs`, ignorando `node_modules`):
- G5 (api/src fora de `api/src/config/`): marcar (a) `X.env` e `X['env']` (ou `X[expr não literal]`) quando `X` é `process`, `globalThis.process`, `global.process`, `globalThis['process']`; (b) desestruturação cujo inicializador é `process`-like e tem elemento `env` ou rest; (c) qualquer uso de `process`-like como valor fora de acesso a propriedade (alias `const p = process`, argumento `f(process)`); (d) import de `process`/`node:process` (`import`, `require`, `import()`).
- G5 (web/src fora de `web/src/config/`): marcar todo `import.meta` cujo pai **não** é acesso por ponto a uma propriedade em `{url, hot, glob, resolve, dirname, filename}` (pega `import.meta.env`, `import.meta['env']`, `const m = import.meta`, `const { env } = import.meta`). Também marcar `process.env` em `web/src` pela mesma lógica da API.
- G12 (api/src e web/src fora das pastas `config/`): `StringLiteral`, `NoSubstitutionTemplateLiteral` e partes de template (`TemplateHead/Middle/Tail`) cujo texto casa `/\blocalhost\b|127\.0\.0\.1|0\.0\.0\.0|(^|[^\w.])\/tmp\/|:\/\/[^\s/'"\`]+:\d{2,5}/i`; e chamada `.listen(<NumericLiteral>)`.
- D11-AST (complemento de imports, se necessário): coletar especificadores de `ImportDeclaration`, `ExportDeclaration` com `moduleSpecifier`, `ImportEqualsDeclaration` externo, `require('…')`, `import('…')`, `ImportTypeNode`; resolver relativos com `path.resolve` (sem extensão, testar extensões/index) e aplicar as mesmas regras de camada.

**G10 — knip**, rodado **por pacote** (cwd `api/` e `web/`) com o binário da raiz: `<raiz>/node_modules/.bin/knip --reporter json --no-progress` (conferir as flags na versão instalada). Configs:
- `api/knip.json`: `{ "entry": ["src/main.ts", "src/jobs/triage-worker.ts", "prisma/seed.ts", "src/**/*.test.ts", "test/**/*.test.ts"], "project": ["src/**/*.ts", "prisma/**/*.ts", "test/**/*.ts"] }`
- `web/knip.json`: `{ "entry": ["src/main.tsx"], "project": ["src/**/*.{ts,tsx}"] }`
- **Proibido**: `ignore`, `ignoreExportsUsedInFile`, `ignoreFiles`, `ignoreDependencies` cobrindo código ou dependências reais, `isIncludeEntryExports: false` mudado para esconder algo. Se surgir falso positivo de ferramenta (ex.: `@types/*` implícito), primeiro tente o plugin/entrada correta; se for inevitável, documente a justificativa em `docs/gates.md`.
- Mapeamento: `files` → `G10 <pkg>/<arquivo>`; `dependencies`/`devDependencies`/`optionalPeerDependencies`/`unlisted`/`binaries`/`unresolved` → `G10 <pkg>/package.json <nome>` (unlisted/unresolved podem usar o arquivo que importa); `exports`/`types`/`nsExports`/`nsTypes`/`enumMembers`/`classMembers`/`duplicates` → `G10 <pkg>/<arquivo> <símbolo>`. Exit ≠ 0 sem nada parseado → `G10 <pkg>/knip.json`.

**G13 — AGENTS.md** (`g13-agents.mjs`): `AGENTS.md` existe e tem ≤ 60 linhas; cada trecho entre crases que pareça caminho (contém `/` ou termina em extensão conhecida, sem espaço, sem `<`, `*`, `{`, sem `http`) existe relativo à raiz (aceitar sufixo `:linha`); cada `npm run <script>` entre crases existe no `package.json` da raiz, e `npm --prefix <pasta> run <script>`/`cd <pasta> && npm run <script>` no da pasta; `CLAUDE.md` contém `AGENTS.md`. Violação → `G13 AGENTS.md` / `G13 CLAUDE.md`, com detalhe do item inválido.

### D12. Hook de pre-commit
`.githooks/pre-commit` (LF, executável — `git update-index --chmod=+x .githooks/pre-commit`):
```sh
#!/bin/sh
# Gates do pre-commit. Bloqueia o commit se falharem.
#   G1 = tipos (tsc --noEmit em api/ e web/)
#   G2 = lint (eslint, zero erro e zero warning)
#   G4-G9, G11, G12 = regras de camada, env e endereço fixo (rápidas)
# G3 (testes) e G10 (código morto) rodam no `npm run gates` completo.
exec node scripts/gates/run.mjs --only G1,G2,G4,G5,G6,G7,G8,G9,G11,G12
```
- Ativação: `git config core.hooksPath .githooks` no `npm run up` (D7 passo 4).
- Sem `node_modules` → o check falha com "rode npm run up" e o commit é bloqueado (falhar fechado).
- `.gitattributes`: `* text=auto eol=lf` (no mínimo `*.sh`, `*.mjs`, `.githooks/*` com `eol=lf`) — hook com CRLF quebra o shebang no Linux.

### D13. Exemplos de violação (regras próprias) e variações (G1–G10)
- Formato compatível com o `kit-gates/`: uma pasta por exemplo com `manifesto` (`regra=`, `cita=`) e `arquivos/<caminho>.modelo`; adicionalmente aceitar `patch.diff` (aplicado com `git apply`) para exemplos que alteram arquivo existente (G13 no AGENTS.md).
  - `scripts/gates/exemplos/G11-worker-com-prisma/` → planta `api/src/jobs/fila-paralela.ts.modelo` importando `@prisma/client` (cita `fila-paralela.ts`).
  - `scripts/gates/exemplos/G11-seed-com-prisma/` (opcional) → patch na seed.
  - `scripts/gates/exemplos/G12-url-fixa-no-front/` → `web/src/link-suporte.ts.modelo` com `'http://localhost:4000/api'` (cita `link-suporte.ts`).
  - `scripts/gates/exemplos/G12-pasta-tmp-na-api/` → `api/src/services/arquivo-temporario.ts.modelo` com `'/tmp/balcao/x'`.
  - `scripts/gates/exemplos/G13-agents-cita-caminho-inexistente/` → `patch.diff` adicionando ao AGENTS.md uma linha com `` `api/src/controllers/` `` (cita `AGENTS.md`).
- `scripts/gates/variacoes/` — violações extras de G1–G10 com **outros nomes e outras formas** (é o que o avaliador fará): `import type` de repositório em http, `export * from '../repositories/x'`, `require('@prisma/client')`, `await import('express')` em serviço, `import type { Multer } from 'multer'`, `typeof import('openai')`, `process['env']`, `const { env } = process`, `import { env } from 'node:process'`, `import.meta['env']`, ciclo de 3 arquivos, ciclo só de tipos, `export type` sem uso, `devDependencies` sem uso no web, `any` em genérico (`Array<any>`), `as any`, import sem uso em `.tsx`, erro de tipo em `.tsx`, teste que lança no topo do arquivo, etc.
- `scripts/gates/exemplos/aplicar.sh [regra|pasta]` (bash, Linux/macOS): exige `git status` limpo; para cada exemplo (padrão: `scripts/gates/exemplos/*`; com `--variacoes`, `scripts/gates/variacoes/*`) planta arquivos/aplica patch, roda `npm run gates`, confere exit ≠ 0 **e** uma linha com a palavra do ID e o termo `cita`, desfaz (remove arquivos plantados, `git checkout --` nos alterados, `git apply -R` no patch) e imprime `barrada`/`NÃO BARRADA`/`sem o ID`; trap em INT/TERM/EXIT para desfazer; sai 0 só se todos `barrada` e o repo voltou limpo. Pode reutilizar a lógica do `kit-gates/verificar.sh` (copiando-o para um diretório temporário junto com uma pasta `violacoes/` montada) para os exemplos só com `.modelo`, mas precisa suportar `patch.diff`.
- Os arquivos `.modelo` ficam fora de `api/src` e `web/src` e não são vistos por nenhuma ferramenta (extensão `.modelo`); ESLint/knip/depcruise não varrem `scripts/gates/exemplos|variacoes` porque só olham `api/` e `web/` — confirmar.

### D14. Documentação
- `AGENTS.md` (≤ 60 linhas; G13 verifica): o que é o Balcão (1 linha); comandos `npm run up`, `npm run down`, `npm run gates`, `npm run gates:exemplos`; o que a subida informa e onde ficam logs/estado (`.balcao/`); contas da seed; regras de camada em bullets curtos (G4–G9, G11, G12, com "onde colocar o quê"); fluxo de trabalho do agente (subir → mudar → `npm run gates` → commit; hook bloqueia); "não faça" (não editar `api/.env` à mão, não `kill -9` por porta, não `npm install` — use `npm ci`/`npm run up`, não suprimir lint/tipo); links: `docs/arquitetura.md`, `docs/ambiente.md`, `docs/gates.md`, `docs/incidentes.md`, `ENUNCIADO.md`.
- `CLAUDE.md`: só `@AGENTS.md` + uma frase.
- `docs/arquitetura.md`: diagrama/descrição das camadas (D9), composição, erros de domínio, onde fica cada tipo, como adicionar uma rota nova sem violar G4/G6.
- `docs/ambiente.md`: como o `up`/`down` funcionam (D2–D7), estado em `.balcao/`, portas, worktrees, testes de integração e caixa-preta (`cd blackbox && npm ci && API_URL=<API> npm test`), troubleshooting real.
- `docs/gates.md`: tabela regra → ferramenta → arquivo de configuração → dica de correção; motivação das regras próprias; como rodar o kit (`bash kit-gates/verificar.sh . "npm run gates"`), os exemplos e as variações.
- `README.md` reescrito para humanos com as seções do ENUNCIADO (ver spec `documentacao-agentes`).

### D15. Registro de incidentes
- `docs/incidentes.md`, uma entrada por erro **real** de agente, no formato:
  ```
  ## N. <título curto>
  - Agente: <Codex | Claude Code | …>
  - O que aconteceu: <sintoma + causa>
  - Mudança no harness: <gate/hook/script/documento + caminho>
  - Commit: <hash curto> (`git show --stat <hash>`)
  ```
- Processo: ao detectar o erro, corrigir o harness num commit próprio (mensagem `harness: …`), depois registrar a entrada citando o hash desse commit (em outro commit — um commit não conhece o próprio hash).
- Candidatos prováveis neste trabalho (registrar só se acontecerem de fato): agente seguindo o CLAUDE.md antigo (`npm run migrate` inexistente); `npm install` reescrevendo lockfile; hook com CRLF/sem bit de execução; regra de gate silenciosamente desligada por opção errada (ex.: `tsPreCompilationDeps` ausente deixando `import type` passar); seed duplicando; agente matando processo de outra worktree por porta.

### D16. Ordem de implementação e commits
Seguir **a ordem do ENUNCIADO**: (0) subir pelo README atual uma vez; (1) Req. 1 ambiente; (2) Req. 2 gates — **primeiro escrever as regras/ferramentas e ver o código "acender", depois corrigir guiado pela saída**, então hook e regras próprias; (3) Req. 3 documentação; (4) Req. 4 incidentes (registrado ao longo do caminho, consolidado no fim). Um commit por grupo de tarefas (ou menor), mensagens em português, sem `--no-verify` depois que o hook existir.

## Risks / Trade-offs

- [Falso negativo silencioso de gate por opção errada] → rodar `bash kit-gates/verificar.sh . "npm run gates"` e `npm run gates:exemplos -- --variacoes` a cada mudança em config de ferramenta (dica do ENUNCIADO).
- [dependency-cruiser não ver alguma forma de import (ex.: `typeof import()`)] → variações em `scripts/gates/variacoes/` cobrem; complemento AST (D11-AST) com o mesmo ID.
- [Knip reportar `@types/*`/binários como falso positivo] → corrigir via entrada/plugin; nunca via `ignore` de arquivos de `api/src`/`web/src`; documentar qualquer exceção.
- [Mudança sutil de comportamento HTTP na refatoração (ordem 401/403/404, chaves do JSON, mensagens)] → rodar a suíte `blackbox/` contra a cópia após cada etapa de refatoração; preservar mensagens literalmente; testes unitários cobrindo ordem de verificação.
- [Testes unitários passarem a exigir `.env` por importar config] → `config` não lança na importação; `DATABASE_URL` validado só em `repositories/prisma.ts`; G3 roda sem `.env`.
- [Porta "livre" no check mas tomada antes do bind (corrida)] → aceitável localmente; o health-check falha com log claro e a re-subida realoca.
- [Processo órfão sobrevivendo ao `down` (tsx watch, vite e filhos)] → matar o **grupo** (`-pid`) e confirmar com `kill(-pid, 0)`; documentar.
- [Desenvolvimento em Windows] → scripts só para Linux/macOS; validar no WSL (repo no FS do WSL ou com `core.autocrlf=false`) e garantir LF via `.gitattributes`.
- [Hook lento] → o hook roda só checks rápidos; G3/G10 ficam no `npm run gates` completo. O ENUNCIADO exige no mínimo tipo e lint.
- [Volume do Postgres persiste após `down`] → intencional (re-subida rápida, seed idempotente); `docker compose -p <proj> down -v` documentado em `docs/ambiente.md` para zerar.

## Migration Plan

1. Não há deploy. A "migração" é do fluxo de desenvolvimento: README/CLAUDE.md antigos → `npm run up`/`down`/`gates` + AGENTS.md.
2. Quem tinha `api/.env` manual: o `up` sobrescreve (o arquivo é gerado). Volumes antigos do projeto Compose `mba-ia-desafio-harness-legado` (nome da pasta) não são reaproveitados; podem ser removidos com `docker compose down -v` na pasta antiga.
3. Rollback: reverter os commits; nenhuma migration de banco foi criada.

## Open Questions

- Nenhuma que mude specs, abordagem ou tarefas. Escolhas de detalhe (nome exato de arquivos novos em `services/`, versão exata das ferramentas) ficam a critério do implementador, desde que respeitem D9–D13 e passem no kit e nas variações.
