# Registro de incidentes

Cada entrada registra um erro observado e a mudança posterior no harness que reduz sua repetição. Audite cada referência com `git show --stat <hash>`.

## 1. A subida não gerava o Prisma Client antes da seed
- Agente: Codex
- O que aconteceu: `npm run seed` falhou após migrations porque o cliente Prisma ainda não tinha sido gerado.
- Mudança no harness: `scripts/ambiente/up.mjs` gera o Prisma Client antes das migrations e da seed.
- Commit: `d093ce9` (`git show --stat d093ce9`)

## 2. A seed falhou na segunda execução
- Agente: Codex
- O que aconteceu: a segunda execução falhou com `P2002` na constraint única de `User.email`.
- Mudança no harness: `api/prisma/seed.ts` passou a usar upsert e criar chamados de exemplo apenas quando ausentes.
- Commit: `aefe090` (`git show --stat aefe090`)

## 3. O CLAUDE.md antigo orientava comandos e caminhos inexistentes
- Agente: Codex
- O que aconteceu: `npm run migrate`, `api/src/controllers/` e `api/tests/` não existiam, conforme a orientação antiga.
- Mudança no harness: `CLAUDE.md` virou ponteiro para `AGENTS.md`, validado pelo G13.
- Commit: `1c41d71` (`git show --stat 1c41d71`)

## 4. O down não encerrava os processos filhos da cópia
- Agente: Codex
- O que aconteceu: após interromper o supervisor, o filho da API continuou ocupando a porta e causou `EADDRINUSE`.
- Mudança no harness: `scripts/ambiente/down.mjs` encerra o grupo de processos registrado para a cópia.
- Commit: `d093ce9` (`git show --stat d093ce9`)

## 5. A consulta de títulos da seed usou aspas de identificador
- Agente: Codex
- O que aconteceu: a consulta PostgreSQL interpretou os títulos entre aspas duplas como nomes de colunas.
- Mudança no harness: `docs/ambiente.md` passou a mostrar títulos como literais entre aspas simples.
- Commit: `b7af40c` (`git show --stat b7af40c`)

## 6. A verificação visual não aguardava a aba do Chrome
- Agente: Codex
- O que aconteceu: o alvo CDP ainda não aparecia na lista logo após abrir a página.
- Mudança no harness: `scripts/ambiente/browser-flow-check.mjs` aguarda o alvo e apresenta erro claro em caso de timeout.
- Commit: `1af18ed` (`git show --stat 1af18ed`)

## 7. O executável do dependency-cruiser foi presumido
- Agente: Codex
- O que aconteceu: a tentativa de usar `bin/depcruise.mjs` falhou; o pacote instalado fornece `bin/dependency-cruiser.mjs`.
- Mudança no harness: `scripts/gates/checks/dependencias.mjs` invoca o caminho confirmado do pacote.
- Commit: `4694849` (`git show --stat 4694849`)

## 8. O G13 lançava erro em vez de relatar a instrução inválida
- Agente: Codex
- O que aconteceu: `npm run gates -- --only G13` revelou `ReferenceError` por nome de variável incorreto no resultado.
- Mudança no harness: `scripts/gates/checks/g13-agents.mjs` retorna a lista correta e tem testes unitários.
- Commit: `c246d40` (`git show --stat c246d40`)

## 9. O executor aceitava uma dica como evidência de violação
- Agente: Codex
- O que aconteceu: o exemplo G13 foi considerado barrado porque a saída mencionava `AGENTS.md`, sem linha final com ID e arquivo.
- Mudança no harness: `scripts/gates/exemplos/aplicar.sh` exige uma linha final correspondente ao manifesto.
- Commit: `62a2453` (`git show --stat 62a2453`)

## 10. G11 não detectava Prisma em `api/prisma/`
- Agente: Claude Code (revisão)
- O que aconteceu: o review encontrou que `api/prisma/seed-extra.ts` podia importar `@prisma/client`; `node_modules` estava excluído do grafo inteiro do dependency-cruiser.
- Mudança no harness: `.dependency-cruiser.cjs` mantém `node_modules` no grafo sem percorrê-lo, e `scripts/gates/variacoes/G11-prisma-em-seed/` reproduz o caso.
- Commit: `03ec4e2` (`git show --stat 03ec4e2`)

## 11. AGENTS.md citava comandos incompatíveis com o ambiente avaliador
- Agente: Claude Code (revisão)
- O que aconteceu: o review encontrou instruções específicas de PowerShell/WSL e caminhos de verificação visual na porta de entrada Linux/macOS.
- Mudança no harness: `AGENTS.md` foi reduzido a instruções portáveis; notas de Windows/WSL foram movidas para `docs/ambiente.md`.
- Commit: `7276d68` (`git show --stat 7276d68`)

## 12. O quoting de shell aninhado alterou comandos e conteúdo
- Agente: Codex
- O que aconteceu: ao preparar Markdown, consultar arquivos/SQL e executar os comandos literais do hook, crases, `$`, aspas e quebras de linha foram interpretados pela camada de shell errada.
- Mudança no harness: notas de quoting foram movidas para o guia de ambiente WSL; as orientações sobre heredoc/patch, `$` e crases, `printf` literal e consulta SQL no `psql` interativo ficaram documentadas.
- Commits: `d4cad6f`, `7222608`, `524e456` e `30abb23` (`git show --stat` para cada hash).

## 13. O teste do alocador dependia das portas reais das cópias
- Agente: Codex
- O que aconteceu: o teste esperava portas padrão livres e falhava quando outra worktree do Balcão estava no ar.
- Mudança no harness: o teste injeta bases altas e a documentação confirma que pode rodar com as cópias ativas.
- Commit: `33344a1` (`git show --stat 33344a1`)

## 14. Defaults fixos em config/ escapavam da G12
- Agente: Codex
- O que aconteceu: a G12 ignorava `api/src/config/` e `web/src/config/`, permitindo defaults que direcionavam API, CORS ou anexos para outra cópia ou caminho compartilhado.
- Mudança no harness: G12 também verifica config e testes; API/worker validam os valores por cópia na inicialização, o front exige `VITE_API_URL` e uma variação reproduz o caminho fixo em config.
- Commit: `43a2a15` (`git show --stat 43a2a15`)
