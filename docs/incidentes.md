# Incidentes do harness

## Incidente 21 — busca com `rg` indisponível no WSL

- **O que aconteceu:** a consulta inicial ao design falhou com `rg: command not found` no Ubuntu WSL.
- **Causa:** presumi que `ripgrep` estivesse instalado, embora não faça parte dos pré-requisitos do enunciado.
- **Mudança no harness:** AGENTS.md orienta usar `git grep` ou `grep` no WSL quando `rg` não estiver instalado.
- **Commit:** `ae6279d` (`git show --stat ae6279d`).

## Incidente 22 — kit Bash com CRLF no checkout WSL

- **O que aconteceu:** `bash kit-gates/verificar.sh` falhou com `set: -\r` e erro de sintaxe.
- **Causa:** o checkout WSL reteve a cópia CRLF criada antes da normalização dos arquivos de shell.
- **Mudança no harness:** AGENTS.md explica como restaurar o script de teste em LF quando houver alternância entre Windows e WSL.
- **Commit:** `601c527` (`git show --stat 601c527`).

## Incidente 23 — comando de sinal com quoting aninhado

- **O que aconteceu:** um comando composto para aguardar e inspecionar o processo do kit falhou no parser Bash antes de executar.
- **Causa:** usei sintaxe de loop e redirecionamento dentro de quoting PowerShell/WSL.
- **Mudança no harness:** AGENTS.md recomenda enviar sinais pelo `wsl ... -- kill` direto, sem quoting intermediário.
- **Commit:** `d9d7a53` (`git show --stat d9d7a53`).

## Incidente 24 — kit oficial sem preparar o ambiente

- **O que aconteceu:** a linha de base do kit falhou em G1 e G13 num clone recém-instalado.
- **Causa:** executei o kit antes de `npm run up`, que gera `api/.env` e o Prisma Client exigidos pelo harness.
- **Mudança no harness:** AGENTS.md instrui subir, confirmar gates verdes e só então validar status limpo e rodar o kit.
- **Commit:** `465a16f` (`git show --stat 465a16f`).

## Incidente 25 — caminho interno do kit presumido

- **O que aconteceu:** a leitura de um modelo do kit falhou com `No such file or directory`.
- **Causa:** supus a árvore de pastas do exemplo sem consultar o manifesto e a listagem real.
- **Mudança no harness:** AGENTS.md instrui confirmar os caminhos de manifestos com `find` antes de abrir arquivos do kit.
- **Commit:** `5204356` (`git show --stat 5204356`).

## Incidente 26 — exemplo G13 aceitava uma dica como violação

- **O que aconteceu:** o executor classificou o exemplo G13 como barrado usando a linha de orientação, que citava `AGENTS.md`, em vez da linha final da violação.
- **Causa:** a busca aceitava qualquer ocorrência do ID e da citação no mesmo trecho, inclusive texto explicativo.
- **Mudança no harness:** `aplicar.sh` só aceita linhas finais iniciadas por `ID arquivo` e contendo a citação do manifesto.
- **Commit:** `62a2453` (`git show --stat 62a2453`).

## Incidente 27 — leitura em lote falhou no quoting PowerShell/WSL

- **O que aconteceu:** a tentativa de exibir várias configurações com um loop e cabeçalhos `printf` falhou antes de abrir os arquivos.
- **Causa:** comandos de shell com variáveis e formato iniciado por hífen foram passados por uma camada PowerShell/WSL.
- **Mudança no harness:** AGENTS.md recomenda comandos diretos de leitura por arquivo e evita loops e cabeçalhos `printf` nesse contexto.
- **Commit:** `8a85b7f` (`git show --stat 8a85b7f`).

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

## Incidente 8 — comando inline de validação das duas cópias

- **O que aconteceu:** a tentativa de compor login, abertura, triagem e upload num `node -e` aninhado no PowerShell falhou no parser antes de chegar ao WSL.
- **Causa:** quoting incompatível entre PowerShell, `wsl bash -c` e o código JavaScript inline.
- **Mudança no harness:** a validação do fluxo foi extraída para `scripts/ambiente/verificar-duas-copias.mjs`, executável pelo Node sem quoting aninhado.
- **Commit:** `1af18ed` (`git show --stat 1af18ed`).

## Incidente 9 — corrida ao abrir aba de navegador

- **O que aconteceu:** o primeiro teste pelo navegador headless falhou porque o endpoint de depuração do Chrome ainda não listava a aba recém-criada.
- **Causa:** o verificador consultou `/json/list` imediatamente após `Target.createTarget` sem aguardar a publicação do alvo.
- **Mudança no harness:** `scripts/ambiente/browser-flow-check.mjs` aguarda a aba por até dois segundos e emite erro claro se ela não aparecer.
- **Commit:** `1af18ed` (`git show --stat 1af18ed`).

## Incidente 10 — caminho Linux consultado no PowerShell

- **O que aconteceu:** `Get-ChildItem /tmp/balcao-a/.balcao/uploads` falhou porque o PowerShell interpretou `/tmp` como `C:\tmp`.
- **Causa:** usei um caminho Linux num comando executado pelo shell Windows em vez de executar a inspeção dentro do WSL.
- **Mudança no harness:** `docs/ambiente.md` explicará que caminhos impressos pelo `npm run up` pertencem ao ambiente Linux/WSL e como executar as verificações de arquivos nele (grupo 9).
- **Commit:** pendente do commit de documentação que registra a correção.

## Incidente 11 — caminho errado do executável dependency-cruiser

- **O que aconteceu:** a verificação direta de `node_modules/dependency-cruiser/bin/depcruise.mjs` falhou com “Cannot find module”.
- **Causa:** assumi o nome do arquivo do binário sem abrir o pacote instalado; o caminho real é `bin/dependency-cruiser.mjs`.
- **Mudança no harness:** `scripts/gates/checks/dependencias.mjs` invoca o arquivo que existe e reporta a falha de ferramenta como violação se o executável não abrir.
- **Commit:** `4694849` (`git show --stat 4694849`).

## Incidente 12 — consulta JSON inline bloqueada pelo PowerShell

- **O que aconteceu:** o comando inline para inspecionar a saída JSON das ferramentas foi interrompido pelo parser do PowerShell antes de rodar no WSL.
- **Causa:** repeti quoting aninhado para JavaScript em `bash -c`, apesar do erro semelhante já registrado no incidente 8.
- **Mudança no harness:** os parsers de relatórios serão testados em módulos `.mjs` versionados, executados diretamente pelo Node, sem código inline no shell.
- **Commit:** `b5eb8e6` (`git show --stat b5eb8e6`).

## Incidente 13 — G13 usava uma variável de resultado inexistente

- **O que aconteceu:** `npm run gates -- --only G13` terminou com `ReferenceError: violacoes is not defined`.
- **Causa:** a função declara `violations`, mas retornava uma variável local chamada `violacoes`.
- **Mudança no harness:** `scripts/gates/checks/g13-agents.mjs` agora serializa `violacoes: violations` e o teste de linha de base é repetido.
- **Commit:** `c246d40` (`git show --stat c246d40`).

## Incidente 14 — edição de Markdown por comando shell falhou

- **O que aconteceu:** a tentativa de atualizar o hash do incidente 12 com um script Python embutido em `bash -lc` falhou antes de gravar o arquivo; o shell tratou as crases do Markdown como substituição de comando.
- **Causa:** usei quoting aninhado para texto com crases em vez de uma edição de arquivo direta.
- **Mudança no harness:** `AGENTS.md` incluirá a orientação para editar documentação com patch de arquivo, sem embutir Markdown em comando shell (grupo 9).
- **Commit:** `1c41d71` (`git show --stat 1c41d71`).

## Incidente 15 — verificador CDP executado no ambiente errado

- **O que aconteceu:** a verificação headless falhou com `ECONNREFUSED 127.0.0.1:9222` ao consultar o Chrome iniciado no Windows.
- **Causa:** executei o verificador no WSL, onde `localhost` não é o loopback do Chrome no Windows.
- **Mudança no harness:** `AGENTS.md` indicará que o verificador CDP deve rodar no mesmo ambiente do navegador; os comandos Linux do projeto continuam no WSL (grupo 9).
- **Commit:** `1c41d71` (`git show --stat 1c41d71`).

## Incidente 16 — espera de login assumia apenas cliente

- **O que aconteceu:** a verificação ampliada da interface expirou após o login admin, aguardando o texto `Novo chamado`.
- **Causa:** o helper de navegador fixava o indicador de login do perfil cliente.
- **Mudança no harness:** `browser-flow-check.mjs` recebe o texto de sucesso esperado por perfil e verifica também o login admin e as estatísticas.
- **Commit:** `d0d7900` (`git show --stat d0d7900`).

## Incidente 17 — presumi que `down` apaga os arquivos de ambiente

- **O que aconteceu:** o comando `npm run down && test ! -e api/.env && npm --prefix api test` parou no `test`, porque `down` derruba os serviços, mas mantém o `.env` gerado.
- **Causa:** assumi que a derrubada também removeria arquivos locais sem conferir `scripts/ambiente/down.mjs`.
- **Mudança no harness:** `docs/ambiente.md` documentará que `down` encerra processos e containers sem apagar os arquivos da cópia; o passo de teste renomeará `.env` temporariamente (grupo 9).
- **Commit:** `1c41d71` (`git show --stat 1c41d71`).

## Incidente 18 — clone local atravessou sistemas de arquivos

- **O que aconteceu:** `git clone --local` do checkout em `/mnt/c` para `/tmp` falhou com `Invalid cross-device link`.
- **Causa:** a opção `--local` tentou criar hard links entre o NTFS montado no WSL e o filesystem Linux.
- **Mudança no harness:** `docs/ambiente.md` registrará que cópias entre esses filesystems devem usar clone normal (sem `--local`); a validação será refeita dessa forma.
- **Commit:** `1c41d71` (`git show --stat 1c41d71`).

## Incidente 19 — quoting aninhado ao executar printf do hook

- **O que aconteceu:** a tentativa de passar o `printf` literal por PowerShell e `wsl bash -lc` falhou no parser de aspas antes de criar o fixture.
- **Causa:** embuti aspas simples e duplas do comando do ENUNCIADO em mais uma camada de shell.
- **Mudança no harness:** `AGENTS.md` explicará que os comandos `printf` literais do hook devem ser digitados no shell WSL do clone, sem quoting intermediário do PowerShell (grupo 9).
- **Commit:** `1c41d71` (`git show --stat 1c41d71`).

## Incidente 20 — clone de teste sem identidade local do Git

- **O que aconteceu:** os dois commits negativos e o commit limpo falharam antes de executar o hook, pois o clone não tinha `user.name` configurado.
- **Causa:** presumi que o clone descartável herdaria a identidade Git do ambiente.
- **Mudança no harness:** `docs/gates.md` mostrará como configurar `user.name` e `user.email` localmente no clone descartável antes dos testes do hook; a validação será repetida após isso (grupo 9).
- **Commit:** `1c41d71` (`git show --stat 1c41d71`).
