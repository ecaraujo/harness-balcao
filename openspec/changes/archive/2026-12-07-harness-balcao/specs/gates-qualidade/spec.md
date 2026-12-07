# Spec Delta

## Purpose

Barra mecanicamente o desvio das regras de arquitetura e qualidade do Balcão com um único comando determinístico e um hook de pre-commit, para que agentes provem que não quebraram nada e aprendam as regras pela saída dos gates.

## ADDED Requirements

### Requirement: Comando único de gates
O repositório SHALL oferecer um comando único na raiz (`npm run gates`) que executa todas as verificações (G1 a G10 e as regras próprias) e SHALL rodar todas elas mesmo quando alguma falha, saindo com código diferente de zero se qualquer regra falhar e com código 0 só se todas passarem.

#### Scenario: Main limpa passa
- **GIVEN** a branch main com dependências instaladas
- **WHEN** `npm run gates` é executado
- **THEN** o comando termina com código 0 e a lista final de violações está vazia

#### Scenario: Não para na primeira falha
- **GIVEN** uma violação de G1 e outra de G10 plantadas ao mesmo tempo
- **WHEN** `npm run gates` é executado
- **THEN** a lista final contém uma linha com `G1` e outra com `G10`, e o código de saída é diferente de zero

### Requirement: Formato da lista final
A saída SHALL terminar com a lista de violações, uma linha por violação, no formato `<ID> <arquivo relativo à raiz>` (ex.: `G4 api/src/http/routes/stats.ts`). Para dependência sem uso, a linha SHALL trazer também o nome da dependência (ex.: `G10 api/package.json left-pad`). Nenhuma outra linha da saída pode conter um ID de regra junto de um caminho de arquivo sem ser violação.

#### Scenario: Linha por violação
- **WHEN** um arquivo `api/src/http/qualquer.ts` importa um repositório
- **THEN** a lista final contém a linha `G4 api/src/http/qualquer.ts`

#### Scenario: Dependência sem uso
- **WHEN** `left-pad` é declarado em `api/package.json` sem uso
- **THEN** a lista final contém uma linha com `G10`, `api/package.json` e `left-pad`

### Requirement: G1 — Zero erro de tipo
Os gates SHALL falhar com `G1 <arquivo>` para qualquer erro de tipo em `api/` (src, prisma, test) e em `web/` (src), inclusive em arquivos novos não importados por ninguém.

#### Scenario: Retorno com tipo errado
- **WHEN** um arquivo novo em `api/src/services/` ou `web/src/` retorna `string` numa função declarada `: number`
- **THEN** a lista final contém `G1` e o caminho desse arquivo

### Requirement: G2 — Lint sem erro e sem warning
Os gates SHALL falhar com `G2 <arquivo>` para qualquer erro ou warning de lint em `api/` e `web/`, acusando no mínimo variável sem uso (inclusive `catch (err)` sem uso), import sem uso e `any` explícito, e acusando também comentários de supressão (`eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`).

#### Scenario: Variável sem uso, import sem uso e any
- **WHEN** um arquivo em `api/src/` ou `web/src/` declara uma variável local sem uso, importa algo sem usar ou anota um parâmetro, retorno, genérico ou cast como `any`
- **THEN** a lista final contém `G2` e o caminho desse arquivo

### Requirement: G3 — Testes unitários passam
Os gates SHALL executar os testes `api/src/**/*.test.ts` sem banco e SHALL falhar com `G3 <arquivo de teste>` quando um teste falha ou o arquivo de teste não carrega.

#### Scenario: Teste falhando
- **WHEN** um arquivo `api/src/services/x.test.ts` contém `expect(1 + 1).toBe(3)`
- **THEN** a lista final contém `G3 api/src/services/x.test.ts`

### Requirement: G4 — http não fala com o banco
Os gates SHALL falhar com `G4 <arquivo>` quando qualquer arquivo em `api/src/http/` importa `@prisma/client` (ou o client gerado `.prisma/client`) ou qualquer módulo de `api/src/repositories/`, por qualquer forma: import de valor, `import type`, `export … from`, `import * as`, `require`, `import()` dinâmico.

#### Scenario: Rota importa repositório
- **WHEN** `api/src/http/qualquer.ts` faz `import { x } from '../repositories/y'` ou `import type { PrismaClient } from '@prisma/client'`
- **THEN** a lista final contém `G4 api/src/http/qualquer.ts`

### Requirement: G5 — Variáveis de ambiente só em config
Os gates SHALL falhar com `G5 <arquivo>` quando `process.env` aparece em `api/src/` fora de `api/src/config/`, ou quando `import.meta.env` aparece em `web/src/` fora de `web/src/config/`, inclusive por acesso com colchetes, desestruturação, alias de `process`/`import.meta` ou import do módulo `process`/`node:process`.

#### Scenario: Leitura de env fora de config
- **WHEN** `api/src/services/x.ts` lê `process.env.AI_MODE` ou `const { env } = process`, ou `web/src/x.ts` lê `import.meta.env.VITE_API_URL` ou `import.meta['env']`
- **THEN** a lista final contém `G5` e o caminho desse arquivo

#### Scenario: Exceção que define a regra
- **WHEN** `api/src/config/env.ts` lê `process.env` e `web/src/config/env.ts` lê `import.meta.env`
- **THEN** nenhuma linha `G5` é emitida para esses arquivos

### Requirement: G6 — Serviços não conhecem HTTP
Os gates SHALL falhar com `G6 <arquivo>` quando qualquer arquivo em `api/src/services/` importa `express` (inclusive `@types/express` e `express-serve-static-core`), `multer` ou qualquer módulo de `api/src/http/`, inclusive imports só de tipo.

#### Scenario: Import só de tipo do Express
- **WHEN** `api/src/services/x.ts` faz `import type { Request } from 'express'`
- **THEN** a lista final contém `G6 api/src/services/x.ts`

#### Scenario: Serviço importa módulo de http
- **WHEN** `api/src/services/x.ts` importa `../http/qualquer`
- **THEN** a lista final contém `G6 api/src/services/x.ts`

### Requirement: G7 — openai só em integrations
Os gates SHALL falhar com `G7 <arquivo>` quando o pacote `openai` (ou subcaminho dele) é importado fora de `api/src/integrations/`, inclusive por import só de tipo.

#### Scenario: openai num serviço
- **WHEN** `api/src/services/x.ts` faz `import OpenAI from 'openai'`
- **THEN** a lista final contém `G7 api/src/services/x.ts`

### Requirement: G8 — Front não importa a API
Os gates SHALL falhar com `G8 <arquivo>` quando qualquer arquivo em `web/` importa um arquivo de `api/`, inclusive imports só de tipo.

#### Scenario: Tipo compartilhado
- **WHEN** `web/src/x.ts` faz `import type { T } from '../../api/src/domain/y'`
- **THEN** a lista final contém `G8 web/src/x.ts`

### Requirement: G9 — Sem import circular
Os gates SHALL falhar com `G9 <arquivo>` quando existe ciclo de imports (inclusive envolvendo imports só de tipo) em `api/src/` ou em `web/src/`, citando pelo menos um arquivo do ciclo.

#### Scenario: Dois arquivos que se importam
- **WHEN** `ciclo-a.ts` importa `ciclo-b.ts` e `ciclo-b.ts` importa `ciclo-a.ts`, em `api/src/` ou em `web/src/`
- **THEN** a lista final contém uma linha `G9` com o caminho de um dos dois arquivos

### Requirement: G10 — Sem código ou dependência morta
Os gates SHALL falhar com `G10 <arquivo>` para arquivo sem uso, export sem uso (inclusive de tipo) e, com `G10 <package.json> <dependência>`, para dependência declarada sem uso, em `api/` e em `web/`.

#### Scenario: Arquivo sem uso
- **WHEN** `api/src/services/relatorio.ts` não é importado por ninguém
- **THEN** a lista final contém `G10 api/src/services/relatorio.ts`

#### Scenario: Export sem uso
- **WHEN** um arquivo usado exporta uma função ou um tipo que nenhum outro arquivo importa
- **THEN** a lista final contém `G10` e o caminho desse arquivo

### Requirement: G11 — Prisma Client só na camada de repositório
Regra própria. Os gates SHALL falhar com `G11 <arquivo>` quando `@prisma/client` (ou `.prisma/client`) é importado em qualquer arquivo de `api/` fora de `api/src/repositories/`. Motivação: o worker e a seed criavam o próprio `PrismaClient` com configuração lida direto do ambiente, duplicando conexão e configuração.

#### Scenario: Worker cria PrismaClient próprio
- **WHEN** `api/src/jobs/x.ts` ou `api/prisma/seed.ts` importa `@prisma/client`
- **THEN** a lista final contém `G11` e o caminho desse arquivo

### Requirement: G12 — Sem endereço fixo no código
Regra própria. Os gates SHALL falhar com `G12 <arquivo>` quando um literal de string ou template em `api/src/` ou `web/src/`, inclusive `config/` e testes, contém `localhost`, `127.0.0.1`, `0.0.0.0`, um caminho em `/tmp/` ou uma URL com porta explícita. A exceção de `config/` vale somente para G5. Motivação: endereços fixos (porta, CORS, URL da API, pasta de anexos) impediam duas cópias de rodar juntas.

#### Scenario: URL fixa no front
- **WHEN** `web/src/x.ts` contém `'http://localhost:4000'`
- **THEN** a lista final contém `G12 web/src/x.ts`

#### Scenario: Caminho fixo na configuração da API
- **WHEN** qualquer arquivo em `api/src/config/`, inclusive um teste, contém `'/tmp/balcao/uploads'`
- **THEN** a lista final contém `G12` e o caminho desse arquivo

### Requirement: G13 — AGENTS.md não mente
Regra própria. Os gates SHALL falhar com `G13 AGENTS.md` quando o `AGENTS.md` passa de 60 linhas, quando cita entre crases um caminho que não existe ou um script `npm run <nome>` que não existe no `package.json` correspondente, e com `G13 CLAUDE.md` quando o `CLAUDE.md` não aponta para o `AGENTS.md`. Motivação: o CLAUDE.md antigo mandava rodar comandos e abrir caminhos inexistentes.

#### Scenario: Caminho inexistente citado
- **WHEN** o AGENTS.md cita `` `api/src/controllers/` ``
- **THEN** a lista final contém `G13 AGENTS.md`

### Requirement: Exemplos versionados das regras próprias
Cada regra própria SHALL ter motivação documentada e pelo menos um exemplo de violação versionado fora de `api/src` e `web/src`, aplicável por um comando documentado no README que planta a violação, roda os gates, confere a linha com o ID e desfaz a violação.

#### Scenario: Aplicar exemplos
- **WHEN** a pessoa roda o comando documentado de exemplos das regras próprias com o git status limpo
- **THEN** para cada regra própria os gates falham com a linha do ID e do arquivo esperado, e o repositório volta limpo ao final

### Requirement: Sem supressões nem exclusões
O código em `api/src/` e `web/src/` SHALL passar nos gates sem comentários de supressão (`eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`) e nenhuma configuração de ferramenta de gate SHALL excluir arquivos dessas pastas, salvo a exceção que define a própria regra, como `api/src/config/` e `web/src/config/` na G5.

#### Scenario: Busca por supressões
- **WHEN** `git grep -n -E "eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck" -- api/src web/src` é executado
- **THEN** nenhuma linha é encontrada

### Requirement: Gates robustos a variações
Cada invariante SHALL barrar violações com outros nomes de arquivo e outras formas de escrever o mesmo erro, sempre em arquivos novos dentro das pastas fixas, e não apenas as violações do `kit-gates/`.

#### Scenario: Kit do repositório
- **WHEN** `bash kit-gates/verificar.sh . "npm run gates"` é executado com o git status limpo
- **THEN** a linha de base passa e todas as violações saem `barrada`

### Requirement: Hook de pre-commit
Um hook do Git versionado SHALL rodar os gates antes de cada commit, no mínimo G1 (tipos) e G2 (lint), e SHALL bloquear o commit quando eles falham. A configuração do hook SHALL mostrar explicitamente que tipo e lint são executados.

#### Scenario: Commit com erro de tipo
- **WHEN** `printf "export const total: number = 'muitos'\n" > api/src/services/teste-hook.ts` é adicionado e commitado
- **THEN** o commit é bloqueado

#### Scenario: Commit com variável sem uso
- **WHEN** um arquivo com `const sobra = 1` sem uso é adicionado em `api/src/services/` e commitado
- **THEN** o commit é bloqueado
