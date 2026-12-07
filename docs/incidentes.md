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

## 12. Crases de Markdown foram executadas ao preparar um caso manual
- Agente: Codex
- O que aconteceu: crases numa string shell com aspas duplas executaram um `cat` não intencional; a causa foi interpolação de comando do Bash ao montar o teste.
- Mudança no harness: `AGENTS.md` orienta usar heredoc literal ou patch ao gerar Markdown pelo shell.
- Commit: `d4cad6f` (`git show --stat d4cad6f`)

## 13. A leitura do fluxo falhou por quoting de shell aninhado
- Agente: Codex
- O que aconteceu: `sed` recebeu uma expressão incompleta porque `$p` foi expandido pelo Bash interno; a tentativa de leitura não alterou arquivos.
- Mudança no harness: `AGENTS.md` lembra de verificar `$` e crases ao compor comandos para shells aninhados.
- Commit: `7222608` (`git show --stat 7222608`)

## 14. O teste do hook não chegou a executar por quoting aninhado
- Agente: Codex
- O que aconteceu: o Bash rejeitou a linha de teste antes de executar porque as aspas simples do código foram escapadas na camada errada.
- Mudança no harness: `AGENTS.md` orienta executar os `printf` literais do hook diretamente no shell do clone.
- Commit: `524e456` (`git show --stat 524e456`)

## 15. A leitura das pastas e da seed falhou por quoting SQL aninhado
- Agente: Codex
- O que aconteceu: o Bash rejeitou a linha antes de executar o `git grep` ou a consulta porque as aspas do SQL foram encaminhadas pela camada errada.
- Mudança no harness: `docs/ambiente.md` orienta abrir o `psql` da cópia e colar nele a consulta SQL documentada.
- Commit: `30abb23` (`git show --stat 30abb23`)

## 16. O teste do alocador foi executado com a worktree B ativa
- Agente: Codex
- O que aconteceu: `npm run test:harness` esperava as portas seguintes livres, mas B reservava 4001, 5174 e 5433; depois de derrubar B, os 15 testes passaram.
- Mudança no harness: `docs/gates.md` registra que os testes do alocador devem rodar sem outra cópia ocupando as portas que verificam.
- Commit: `ba05cdf` (`git show --stat ba05cdf`)
