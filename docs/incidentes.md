# Registro de incidentes

Cada entrada documenta um erro observado durante o trabalho e aponta para o commit posterior que mudou o harness para reduzir a chance de repetição. As referências podem ser auditadas com `git show --stat <hash>`.

## 1. README omitia a geração do Prisma Client
- Agente: Codex
- O que aconteceu: seguindo o README, `npm run seed` falhou porque o Prisma Client ainda não havia sido gerado.
- Mudança no harness: `scripts/ambiente/up.mjs` gera o Prisma Client durante a subida.
- Commit: `d093ce9` (`git show --stat d093ce9`)

## 2. A seed duplicava contas na segunda execução
- Agente: Codex
- O que aconteceu: a segunda execução da seed falhou com `P2002` na constraint única de `User.email`.
- Mudança no harness: a seed passou a usar upsert; `docs/ambiente.md` registra a idempotência e a re-subida segura.
- Commit: `2d45c65` (`git show --stat 2d45c65`)

## 3. CLAUDE.md recomendava caminhos e comando inexistentes
- Agente: Codex
- O que aconteceu: `npm run migrate` falhou com script inexistente, e `api/src/controllers/` e `api/tests/` não existiam.
- Mudança no harness: `CLAUDE.md` passou a apontar para `AGENTS.md`, com referências verificadas por G13.
- Commit: `1c41d71` (`git show --stat 1c41d71`)

## 4. O processo em background terminou com a sessão WSL
- Agente: Codex
- O que aconteceu: o teste blackbox recebeu `ECONNREFUSED` após a API iniciada com `nohup` terminar junto da sessão.
- Mudança no harness: `scripts/ambiente/up.mjs` inicia e controla processos persistentes por cópia.
- Commit: `d093ce9` (`git show --stat d093ce9`)

## 5. Ctrl+C deixou filho da API vivo
- Agente: Codex
- O que aconteceu: o supervisor encerrou, mas `tsx watch` continuou na porta 4000 e causou `EADDRINUSE`.
- Mudança no harness: `scripts/ambiente/down.mjs` encerra o grupo de processos associado à cópia.
- Commit: `d093ce9` (`git show --stat d093ce9`)

## 6. Consulta SQL usou aspas de identificador nos títulos
- Agente: Codex
- O que aconteceu: a consulta de contagens falhou porque títulos foram delimitados com aspas duplas, interpretadas pelo PostgreSQL como nomes de colunas.
- Mudança no harness: `docs/ambiente.md` traz consulta executável com literais de texto entre aspas simples.
- Commit: `b7af40c` (`git show --stat b7af40c`)

## 7. Gravação de arquivos no WSL falhou por quoting aninhado
- Agente: Codex
- O que aconteceu: um `bash -lc` embutido em PowerShell interpolou expressões JavaScript do heredoc e abortou a gravação.
- Mudança no harness: os módulos de ambiente são arquivos versionados e testáveis com Node; a implementação foi gravada por patch de arquivo.
- Commit: `d093ce9` (`git show --stat d093ce9`)

## 8. Validação das cópias falhou por JavaScript inline no PowerShell
- Agente: Codex
- O que aconteceu: `node -e` aninhado em PowerShell e `wsl bash -c` falhou no parser antes do fluxo de navegador.
- Mudança no harness: `scripts/ambiente/verificar-duas-copias.mjs` executa o fluxo sem código inline no shell.
- Commit: `1af18ed` (`git show --stat 1af18ed`)

## 9. Verificação CDP consultou a aba cedo demais
- Agente: Codex
- O que aconteceu: o Chrome ainda não listava o alvo logo após `Target.createTarget`.
- Mudança no harness: `scripts/ambiente/browser-flow-check.mjs` aguarda a aba aparecer e informa timeout claramente.
- Commit: `1af18ed` (`git show --stat 1af18ed`)

## 10. Caminho Linux foi consultado no PowerShell
- Agente: Codex
- O que aconteceu: `Get-ChildItem /tmp/...` resolveu o caminho no Windows em vez de acessar o filesystem Linux.
- Mudança no harness: `docs/ambiente.md` identifica os caminhos como pertencentes ao shell que executou `npm run up` e dá exemplo de inspeção no WSL.
- Commit: `b7af40c` (`git show --stat b7af40c`)

## 11. Caminho do executável dependency-cruiser foi presumido
- Agente: Codex
- O que aconteceu: a leitura de `bin/depcruise.mjs` falhou porque o pacote instalado fornece `bin/dependency-cruiser.mjs`.
- Mudança no harness: `scripts/gates/checks/dependencias.mjs` invoca o executável existente e informa falha ao abrir a ferramenta.
- Commit: `4694849` (`git show --stat 4694849`)

## 12. Parser JSON inline foi bloqueado pelo PowerShell
- Agente: Codex
- O que aconteceu: o parser de relatórios dentro de `bash -c` foi interrompido pelo quoting entre shells.
- Mudança no harness: parsers ficam em módulos `.mjs` versionados e executados diretamente pelo Node.
- Commit: `b5eb8e6` (`git show --stat b5eb8e6`)

## 13. G13 retornou variável inexistente
- Agente: Codex
- O que aconteceu: `npm run gates -- --only G13` lançou `ReferenceError` porque o retorno usava `violacoes` em vez de `violations`.
- Mudança no harness: `scripts/gates/checks/g13-agents.mjs` serializa a variável correta e tem teste de linha de base.
- Commit: `c246d40` (`git show --stat c246d40`)

## 14. Edição de Markdown por shell falhou nas crases
- Agente: Codex
- O que aconteceu: crases de Markdown foram tratadas como substituição de comando durante uma edição inline.
- Mudança no harness: `AGENTS.md` orienta editar Markdown com patch de arquivo, sem shell intermediário.
- Commit: `1c41d71` (`git show --stat 1c41d71`)

## 15. Verificador CDP foi executado no WSL
- Agente: Codex
- O que aconteceu: o verificador recebeu `ECONNREFUSED` porque o Chrome de depuração estava no Windows, não no loopback do WSL.
- Mudança no harness: `AGENTS.md` instrui rodar o verificador no mesmo ambiente do navegador.
- Commit: `1c41d71` (`git show --stat 1c41d71`)

## 16. Verificação de login assumia o perfil cliente
- Agente: Codex
- O que aconteceu: o fluxo admin expirou esperando o texto de sucesso exclusivo da tela cliente.
- Mudança no harness: `browser-flow-check.mjs` recebe o indicador esperado por perfil e valida login admin e estatísticas.
- Commit: `d0d7900` (`git show --stat d0d7900`)

## 17. Presumi que down apagava arquivos de ambiente
- Agente: Codex
- O que aconteceu: um teste parou porque `npm run down` encerra serviços, mas preserva `api/.env` e `web/.env.local`.
- Mudança no harness: `docs/ambiente.md` explica quais arquivos de configuração persistem após a derrubada.
- Commit: `b7af40c` (`git show --stat b7af40c`)

## 18. Clone local atravessou filesystems
- Agente: Codex
- O que aconteceu: `git clone --local` entre `/mnt/c` e `/tmp` falhou com `Invalid cross-device link`.
- Mudança no harness: `AGENTS.md` orienta usar clone normal entre filesystems.
- Commit: `1c41d71` (`git show --stat 1c41d71`)

## 19. Comando printf do hook falhou no quoting aninhado
- Agente: Codex
- O que aconteceu: o `printf` literal do ENUNCIADO falhou ao atravessar PowerShell e `wsl bash -lc`.
- Mudança no harness: `AGENTS.md` instrui digitar os comandos de teste no shell WSL, sem camada PowerShell.
- Commit: `1c41d71` (`git show --stat 1c41d71`)

## 20. Clone de teste não tinha identidade Git
- Agente: Codex
- O que aconteceu: os commits negativos pararam antes do hook porque `user.name` não estava configurado.
- Mudança no harness: `docs/gates.md` documenta configurar `user.name` e `user.email` no clone descartável.
- Commit: `2d45c65` (`git show --stat 2d45c65`)

## 21. ripgrep não estava instalado no WSL
- Agente: Codex
- O que aconteceu: a consulta inicial ao design falhou com `rg: command not found`.
- Mudança no harness: `AGENTS.md` recomenda `git grep` ou `grep` quando `rg` não estiver disponível.
- Commit: `ae6279d` (`git show --stat ae6279d`)

## 22. Kit Bash estava com CRLF no checkout WSL
- Agente: Codex
- O que aconteceu: o kit falhou com `set: -\r` após alternância de checkout entre Windows e WSL.
- Mudança no harness: `AGENTS.md` documenta restaurar `kit-gates/verificar.sh` em LF.
- Commit: `601c527` (`git show --stat 601c527`)

## 23. Comando de controle de processo falhou por quoting
- Agente: Codex
- O que aconteceu: loop e redirecionamento aninhados entre PowerShell e Bash falharam no parser ao inspecionar o processo do kit.
- Mudança no harness: `AGENTS.md` usa `npm run down` dentro da cópia para encerrar seus processos.
- Commit: `30afd9c` (`git show --stat 30afd9c`)

## 24. Kit oficial foi executado antes de preparar o ambiente
- Agente: Codex
- O que aconteceu: a linha de base do kit falhou em G1 e G13 antes da geração de `.env` e Prisma Client.
- Mudança no harness: `AGENTS.md` instrui subir, confirmar gates verdes e depois validar status limpo antes do kit.
- Commit: `465a16f` (`git show --stat 465a16f`)

## 25. Caminho interno do kit foi presumido
- Agente: Codex
- O que aconteceu: a abertura de um exemplo falhou porque a árvore do kit foi assumida sem inspeção.
- Mudança no harness: `AGENTS.md` instrui listar os manifestos com `find` antes de abrir arquivos internos.
- Commit: `5204356` (`git show --stat 5204356`)

## 26. Exemplo G13 aceitava texto de orientação
- Agente: Codex
- O que aconteceu: o executor considerou o exemplo barrado com base numa dica que mencionava `AGENTS.md`, sem exigir linha final de violação.
- Mudança no harness: `scripts/gates/exemplos/aplicar.sh` só aceita linha final iniciada por `ID arquivo` com a citação do manifesto.
- Commit: `62a2453` (`git show --stat 62a2453`)

## 27. Leitura em lote falhou no quoting PowerShell/WSL
- Agente: Codex
- O que aconteceu: loop com variáveis e cabeçalhos `printf` falhou antes de exibir as configurações.
- Mudança no harness: `AGENTS.md` instrui leituras diretas por arquivo sem loop e cabeçalho `printf` nesse cenário.
- Commit: `30afd9c` (`git show --stat 30afd9c`)

## 28. Instrução de kill não era portável
- Agente: Codex
- O que aconteceu: uma instrução com `wsl ... -- kill` não funcionava no Linux/macOS, em conflito com os pré-requisitos do projeto.
- Mudança no harness: `AGENTS.md` manda parar a cópia com `npm run down`, que usa os módulos Node do projeto.
- Commit: `30afd9c` (`git show --stat 30afd9c`)

## 29. Consulta SQL falhou ao aninhar shell do Windows e WSL
- Agente: Codex
- O que aconteceu: a primeira tentativa de validar a consulta SQL documentada terminou com EOF de aspas no Bash, antes do PostgreSQL.
- Mudança no harness: `AGENTS.md` instrui executar comandos no shell indicado sem aninhar quoting e usar `psql -c` diretamente no WSL.
- Commit: `b7af40c` (`git show --stat b7af40c`)

## 30. CLI rejeitou opção de fork para chamada com repositório
- Agente: Codex
- O que aconteceu: `gh repo fork <repositório> --remote=false` foi rejeitado porque essa versão do comando não aceita `--remote` quando o repositório é informado como argumento.
- Mudança no harness: `AGENTS.md` orienta conferir a ajuda para o modo exato antes de combinar opções de uma CLI.
- Commit: `8df0c94` (`git show --stat 8df0c94`)

## 31. Push pelo WSL aguardou credenciais ausentes
- Agente: Codex
- O que aconteceu: `git push` pelo WSL ficou aguardando porque aquele shell não tinha helper/autenticação GitHub configurados; o push pelo Git do Windows autenticado concluiu.
- Mudança no harness: `AGENTS.md` avisa que credenciais variam entre shells e orienta publicar pelo shell autenticado.
- Commit: `f9f0fda` (`git show --stat f9f0fda`)

## 32. PowerShell separou uma revisão de stash sem aspas
- Agente: Codex
- O que aconteceu: `git stash show --stat --include-untracked stash@{0}` falhou com argumentos extras porque PowerShell interpretou as chaves da revisão; a forma citada `"stash@{0}"` funcionou.
- Mudança no harness: `AGENTS.md` orienta proteger revisões Git entre chaves quando comandos são executados no PowerShell.
- Commit: `cb956d0` (`git show --stat cb956d0`)
