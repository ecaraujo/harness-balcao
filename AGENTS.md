# Balcão — entrada do agente
Central de chamados: clientes abrem chamados, a triagem roda em worker separado, agentes respondem e admins acompanham estatísticas.

## Ambiente e fluxo
- `npm run up` migra, semeia e sobe API, worker e front; anote API, front, banco, anexos e logs informados.
- `npm run down` para somente esta cópia. Estado, logs e anexos ficam em `.balcao/`.
- Fluxo: subir → mudar → `npm run gates` → commit. O hook ativo pelo `up` bloqueia tipo e lint.
- `npm run gates:exemplos` aplica e desfaz os exemplos próprios; comece sempre de `git status` limpo.
- Antes do kit oficial, execute `npm run up`, confirme `npm run gates` verde e só então confira `git status` limpo.

## Contas da seed
- Admin: admin@balcao.dev / Admin@123.
- Atendente: agente@balcao.dev / Agente@123.
- Cliente: cliente@balcao.dev / Cliente@123.

## Regras de camada
- `api/src/http/` recebe HTTP e chama serviços; nunca importa Prisma nem `api/src/repositories/` (G4).
- `api/src/config/` lê ambiente; `web/src/config/` lê `import.meta.env` (G5).
- `api/src/services/` contém negócio, sem Express, Multer ou `api/src/http/` (G6).
- `api/src/integrations/` contém OpenAI; `api/src/repositories/` contém Prisma (G7, G11).
- `web/src/` não importa `api/`; mantenha imports sem ciclos em API e web (G8, G9).
- Não fixe host, porta ou pasta local na API/front; use configuração por cópia (G12).
- Coloque tipos e erros compartilhados em `api/src/domain/`; detalhe em `docs/arquitetura.md`.

## Não faça
- Não altere contrato/comportamento da API nem da interface.
- Não edite `api/.env` ou `web/.env.local` à mão; `npm run up` os gera e instala com `npm ci`. Não use `npm install`.
- Não use supressões de lint/tipo, nem exclusões que escondam `api/src/` ou `web/src/`.
- Não mate processos por porta; use `npm run down` dentro da cópia certa.

## Verificação e detalhes
- No WSL, prefira `git grep` ou `grep`; `rg` pode não estar instalado.
- `find kit-gates/violacoes -name manifesto` lista os exemplos do kit antes de abrir um arquivo interno.
- Se o kit falhar com CRLF após alternar shells, restaure `kit-gates/verificar.sh` com `git checkout -- kit-gates/verificar.sh`.
- Leia regras com `cat docs/gates.md`; execute cada comando no shell indicado (`psql -c` no WSL) e edite Markdown com patch de arquivo.
- Antes de combinar opções de uma CLI, confira a ajuda para o modo exato com e sem argumentos.
- Credenciais GitHub variam entre shells; publique pelo shell em que a autenticação Git está configurada.
- Em clone descartável, configure identidade Git local antes dos commits de teste; digite os `printf` literais do hook no shell WSL.
- Rode `node scripts/ambiente/browser-flow-check.mjs` no Windows host onde o Chrome foi iniciado.
- Ao mover cópias entre filesystems, clone normalmente, sem `--local`.
- Detalhes: [arquitetura](docs/arquitetura.md), [ambiente](docs/ambiente.md), [gates](docs/gates.md), [incidentes](docs/incidentes.md) e [especificação](ENUNCIADO.md).
