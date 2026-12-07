# Balcão — entrada do agente

## Ciclo de trabalho
- `npm run up` migra, carrega a seed e sobe API, worker e front; anote API, front, banco e anexos impressos.
- `npm run down` para somente esta cópia.
- Faça a mudança, rode `npm run gates` e então commit. O hook do Git também bloqueia tipo e lint.
- `npm run gates:exemplos` aplica e desfaz exemplos das regras próprias; requer árvore limpa.
- Antes do kit oficial, prepare a cópia com `npm run up`, confirme `npm run gates` verde e deixe o Git limpo.

## Contas da seed
- Admin: admin@balcao.dev / Admin@123.
- Atendente: agente@balcao.dev / Agente@123.
- Cliente: cliente@balcao.dev / Cliente@123.

## Regras de camada
- `api/src/http/` chama serviços; não importa Prisma nem `api/src/repositories/` (G4).
- `api/src/config/` e `web/src/config/` são os únicos pontos de leitura de ambiente (G5).
- `api/src/services/` contém negócio e não depende de Express, Multer ou `api/src/http/` (G6).
- `openai` só é importado em `api/src/integrations/`; Prisma só em `api/src/repositories/` (G7, G11).
- `web/src/` não importa `api/`; API e web não têm ciclos de import (G8, G9).
- G10 remove arquivos, exports e dependências sem uso; consulte `docs/gates.md`.
- Não fixe endereço, porta ou caminho local na API nem no front (G12).
- Use `api/src/domain/` para tipos e erros compartilhados; veja [arquitetura](docs/arquitetura.md).

## Não faça
- Não altere o contrato/comportamento da API ou da interface.
- Não edite arquivos `.env` gerados por `npm run up`; instale dependências com `npm ci`, nunca `npm install`.
- Não use supressões de lint/tipo nem exclusões que escondam `api/src/` ou `web/src/`.
- Não mate processos por porta; use `npm run down` na cópia certa.
- Ao gerar Markdown pelo shell, use heredoc literal ou patch para preservar crases.
- Em shells aninhados, confira o quoting de `$` e crases para o shell interno.
- Execute os `printf` literais do hook diretamente no shell do clone, sem quoting aninhado.

## Detalhes
- [Ambiente](docs/ambiente.md), [gates](docs/gates.md), [incidentes](docs/incidentes.md) e [ENUNCIADO](ENUNCIADO.md).
