# Documentação de agentes Specification

## Purpose

Dá aos agentes uma porta de entrada curta e verificável (AGENTS.md) e aos humanos um README fiel, para que ninguém siga instruções que não existem ou estão desatualizadas.

## Requirements

### Requirement: AGENTS.md como índice enxuto
A raiz SHALL ter um `AGENTS.md` com no máximo 60 linhas que funciona como índice: como subir, derrubar e rodar os gates, as contas da seed, as regras de camada (G4–G8, G11, G12 resumidas) e onde está o detalhe (links para `docs/`).

#### Scenario: Tamanho e conteúdo
- **WHEN** `wc -l AGENTS.md` é executado
- **THEN** o resultado é no máximo 60
- **AND** o arquivo cita os comandos de subir, derrubar e gates, as três contas da seed, as regras de camada e os arquivos de detalhe

### Requirement: AGENTS.md só cita o que existe
Todo comando e todo caminho citados no `AGENTS.md` SHALL existir e funcionar; comando com placeholder só vale se o próprio AGENTS.md explica como preenchê-lo.

#### Scenario: Conferência mecânica
- **WHEN** `npm run gates` é executado
- **THEN** a regra G13 confirma que cada caminho entre crases existe e que cada `npm run <script>` existe no `package.json` correspondente

### Requirement: CLAUDE.md aponta para o AGENTS.md
O `CLAUDE.md` SHALL deixar de conter instruções próprias e SHALL apenas apontar para o `AGENTS.md`.

#### Scenario: Ponteiro
- **WHEN** o `CLAUDE.md` é aberto
- **THEN** ele contém apenas a referência ao `AGENTS.md` (ex.: `@AGENTS.md`) e uma frase dizendo que as instruções estão lá

### Requirement: README para humanos
O `README` SHALL ser reescrito para humanos com as seções: Como rodar (pré-requisitos, comandos de subir, derrubar e gates, e o que a subida informa); Contas da seed; Gates (regras G1–G10 e próprias, ferramenta de cada uma e como aplicar o exemplo de violação de cada regra própria); Decisões (isolamento das cópias, correção das violações existentes, mudanças na documentação para agentes); link para o registro de incidentes.

#### Scenario: Seções presentes
- **WHEN** o README é aberto
- **THEN** ele contém as seções "Como rodar", "Contas da seed", "Gates", "Decisões" e um link para `docs/incidentes.md`

### Requirement: Detalhe em docs
O detalhe que não cabe no AGENTS.md SHALL ficar em arquivos de `docs/` citados por ele (arquitetura/camadas, ambiente/troubleshooting, gates), e esses arquivos SHALL ser coerentes com o código e os scripts reais.

#### Scenario: Progressive disclosure
- **WHEN** um agente precisa saber por que uma regra existe ou como depurar a subida
- **THEN** encontra a resposta num arquivo de `docs/` linkado pelo AGENTS.md, sem que o AGENTS.md repita esse conteúdo
