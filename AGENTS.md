# Balcão — entrada do agente

## Ambiente e gates
- Execute `npm run up` para migrar, semear e iniciar API, worker e front. Anote os quatro endereços/pastas impressos.
- Execute `npm run down` para derrubar somente esta cópia. Ele mantém os arquivos `.env` gerados.
- Execute `npm run gates` antes de concluir. Os exemplos próprios rodam com `npm run gates:exemplos`.
- Antes do kit oficial, execute `npm run up`, confirme `npm run gates` verde e só então confira `git status` limpo.
- Em teste sem ambiente, renomeie `api/.env` temporariamente e restaure-o ao terminar.

## Contas da seed
- Admin: admin@balcao.dev / Admin@123.
- Atendente: agente@balcao.dev / Agente@123.
- Cliente: cliente@balcao.dev / Cliente@123.

## Regras de camada
- `api/src/http/` recebe HTTP e chama serviços; não acessa Prisma nem repositórios.
- `api/src/services/` contém regras de negócio e não importa Express, Multer ou HTTP.
- `api/src/repositories/` é a única camada que importa Prisma Client.
- `api/src/integrations/` concentra integrações externas; variáveis de ambiente ficam em `api/src/config/`.
- `web/src/` não importa `api/`; endereços são lidos em `web/src/config/`.

## Cuidados para validações
- No WSL, prefira `git grep` ou `grep`; `rg` pode não estar instalado.
- Antes de abrir um arquivo interno do kit, confirme o caminho com `find kit-gates/violacoes -name manifesto`.
- Se o kit der erro de CRLF após alternar Windows/WSL, restaure `kit-gates/verificar.sh` com `git checkout -- kit-gates/verificar.sh`.
- Para sinais de processo no WSL, use uma chamada `wsl ... -- kill -TERM <pid>` direta; evite laços e redirecionamentos em quoting aninhado.
- Para ler arquivos no WSL, prefira chamadas diretas como `cat <arquivo>`; evite loops e `printf` de cabeçalhos no PowerShell.
- Use patch de arquivo para Markdown com crases; não embuta esse texto em comando shell.
- Rode o verificador CDP `node scripts/ambiente/browser-flow-check.mjs` no Windows host onde o Chrome foi iniciado.
- Ao copiar `/mnt/c` para `/tmp`, use clone normal, sem `--local` (hard links cruzam filesystems).
- Antes de testar commits num clone, configure a identidade Git local se estiver ausente.
- Digite os `printf` literais dos testes do hook no shell WSL do clone; evite quoting intermediário no PowerShell.
- Leia `docs/incidentes.md` para os erros anteriores e as mudanças que evitam repeti-los.
