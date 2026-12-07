# Incidentes do harness

Rascunho de incidentes observados no baseline. Os hashes serão preenchidos em
um commit posterior ao commit de cada correção de harness, conforme D15.

## 1. O README não gera o Prisma Client
- Agente: Codex
- O que aconteceu: seguindo os passos do README, `npm run seed` falhou porque
  o Prisma Client ainda não havia sido gerado; a sequência documentada omitia
  `npx prisma generate`.
- Mudança no harness: adicionar a geração do Prisma Client à subida (`scripts/ambiente/up.mjs`, grupo 3).
- Commit: pendente do commit de harness da correção.

## 2. A seed duplica contas na segunda execução
- Agente: Codex
- O que aconteceu: a segunda execução de `npm run seed` falhou com `P2002`
  na constraint única de `User.email`, porque a seed usa `create`.
- Mudança no harness: tornar a seed idempotente com upsert e criação condicional dos chamados (`api/prisma/seed.ts`, grupo 2).
- Commit: `aefe090` (`git show --stat aefe090`).

## 3. O CLAUDE.md recomenda caminhos e comando inexistentes
- Agente: Codex
- O que aconteceu: `npm run migrate` falhou com “Missing script” e os caminhos
  `api/src/controllers/` e `api/tests/` citados no CLAUDE.md não existem.
- Mudança no harness: substituir o CLAUDE.md por ponteiro ao AGENTS.md e
  validar referências com G13 (`CLAUDE.md`, `AGENTS.md`, `scripts/gates/checks/g13-agents.mjs`, grupo 9).
- Commit: pendente do commit de harness da correção.

## 4. O processo em background terminou junto da sessão WSL
- Agente: Codex
- O que aconteceu: o primeiro teste blackbox no WSL recebeu `ECONNREFUSED`
  em todos os testes porque a API iniciada com `nohup` encerrou ao terminar a
  sessão que a iniciou.
- Mudança no harness: iniciar e controlar API, worker e front em grupos de
  processos persistentes com estado por cópia (`scripts/ambiente/up.mjs`, grupo 3).
- Commit: pendente do commit de harness da correção.

## 5. Ctrl+C deixou o processo filho da API vivo
- Agente: Codex
- O que aconteceu: interromper a sessão `npm run dev` encerrou o processo
  supervisor, mas o filho `tsx watch` continuou escutando na porta 4000 e
  causou `EADDRINUSE` na verificação seguinte.
- Mudança no harness: guardar o PID líder do grupo e encerrar o grupo completo
  durante `npm run down` (`scripts/ambiente/down.mjs`, grupo 3).
- Commit: pendente do commit de harness da correção.

## 6. A consulta de contagens usou aspas de identificador para os títulos
- Agente: Codex
- O que aconteceu: a seed passou três vezes, mas a consulta SQL de validação
  falhou com “column ... does not exist” porque os títulos foram delimitados
  com aspas duplas, que no PostgreSQL identificam colunas.
- Mudança no harness: documentar uma consulta repetível com literais SQL
  delimitados corretamente em `docs/ambiente.md` (grupo 9).
- Commit: pendente do commit de harness da correção.
## Incidente 7 — gravação de arquivos no WSL

- **O que aconteceu:** a gravação dos módulos do grupo 3 por um `bash -lc` embutido em PowerShell teve interpolação das expressões JavaScript pelo shell e a tentativa falhou.
- **Causa:** uso de uma camada de quoting aninhada para um heredoc com crases e `${...}`.
- **Mudança no harness:** os módulos são mantidos como arquivos versionados e verificados com `node --test`; a implementação foi gravada usando patch de arquivo, sem shell intermediário.
- **Commit:** `d093ce9` (`git show --stat d093ce9`).
