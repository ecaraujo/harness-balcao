# Ambiente local Specification

## Purpose

Permite que qualquer agente ou pessoa suba e derrube o Balcão inteiro (banco, API, worker e front) com um comando, a partir de um clone limpo, com várias cópias do repositório rodando ao mesmo tempo sem conflito.

## Requirements

### Requirement: Subida com um comando a partir de clone limpo
O repositório SHALL oferecer um comando único na raiz (`npm run up`) que, num clone limpo e sem nenhum outro passo, deixa no ar o Postgres da cópia, a API, o worker de triagem e o front, com dependências instaladas pelos lockfiles, Prisma Client gerado, migrations aplicadas e seed carregada. Pré-requisitos: só Linux ou macOS, Docker, Git e Node.js LTS.

#### Scenario: Clone limpo sobe tudo
- **GIVEN** um clone novo do fork numa pasta vazia, sem `node_modules`, sem `api/.env` e sem containers da cópia
- **WHEN** a pessoa roda `npm run up` na raiz
- **THEN** o comando termina com código 0
- **AND** `GET <API>/api/health` responde 200 com `{"status":"ok","db":"ok"}`
- **AND** o front responde HTTP 200 no endereço informado
- **AND** o login de `cliente@balcao.dev` / `Cliente@123` funciona

#### Scenario: Falha de subida é explícita
- **WHEN** um serviço não fica saudável dentro do tempo limite (ex.: API não responde ao health)
- **THEN** o comando termina com código diferente de zero e mostra o caminho do log e as últimas linhas do log do serviço que falhou

### Requirement: Subida informa os dados da cópia
Ao final, a subida SHALL imprimir o endereço da API, o endereço do front, a identificação do banco (host, porta, nome da base e projeto/container) e o caminho absoluto da pasta de anexos daquela cópia, além de como derrubar.

#### Scenario: Resumo impresso
- **WHEN** `npm run up` termina com sucesso
- **THEN** a saída contém linhas rotuladas com a URL da API (`http://localhost:<porta>`), a URL do front (`http://localhost:<porta>`), o banco (`postgresql://…@localhost:<porta>/<base>` e o nome do projeto Docker) e a pasta de anexos (caminho absoluto)

### Requirement: Subida idempotente
Rodar a subida de novo sem derrubar antes SHALL funcionar sem erro, reaproveitando portas e processos da própria cópia, sem duplicar nem quebrar a seed.

#### Scenario: Segunda subida seguida
- **GIVEN** a cópia já está no ar após `npm run up`
- **WHEN** `npm run up` é executado de novo
- **THEN** o comando termina com código 0, informa os mesmos endereços, banco e pasta de anexos
- **AND** as três contas da seed continuam fazendo login
- **AND** a quantidade de usuários da seed e de chamados de exemplo da seed no banco não aumenta

#### Scenario: Seed rodada várias vezes
- **WHEN** a seed é executada duas ou mais vezes no mesmo banco
- **THEN** cada execução termina com código 0 e existe exatamente um usuário para cada e-mail da seed e um único exemplar de cada chamado de exemplo da seed

### Requirement: Derrubada isolada por cópia
O repositório SHALL oferecer um comando (`npm run down`) que encerra tudo o que a subida daquela cópia iniciou (API, worker, front e o container do Postgres dela, incluindo processos filhos) sem afetar outras cópias. Rodar a derrubada com nada no ar SHALL terminar sem erro.

#### Scenario: Derrubar uma cópia mantém a outra
- **GIVEN** as cópias A e B estão no ar
- **WHEN** `npm run down` é executado na cópia B
- **THEN** nenhum processo ou container da cópia B continua rodando e as portas dela ficam livres
- **AND** `GET <API da A>/api/health` continua respondendo 200

#### Scenario: Subir de novo depois de derrubar
- **GIVEN** a cópia B foi derrubada
- **WHEN** `npm run up` é executado na cópia B
- **THEN** a cópia sobe sem erro e as contas da seed entram

### Requirement: Isolamento entre cópias
Duas cópias do repositório (ex.: worktrees) SHALL rodar ao mesmo tempo, cada uma com as próprias portas (API, front e banco), o próprio banco, a própria pasta de anexos e o próprio worker, e cada front SHALL conversar com a API da sua cópia (URL da API e origem CORS por cópia).

#### Scenario: Duas worktrees simultâneas
- **GIVEN** `copia-a` no ar e `git worktree add ../copia-b` criado a partir dela
- **WHEN** `npm run up` roda em `copia-b`
- **THEN** as portas, o banco e a pasta de anexos informados por `copia-b` são diferentes dos de `copia-a`
- **AND** o login pelo front funciona nas duas cópias

#### Scenario: Dados não vazam entre cópias
- **WHEN** o cliente da seed abre o chamado "Fatura em dobro, urgente" / "Paguei duas vezes a mesma fatura." pelo front da cópia A
- **THEN** em até 15 segundos a tela do chamado troca "Em triagem" por "Financeiro / prioridade Urgente"
- **AND** um anexo `.txt` enviado a esse chamado aparece na pasta de anexos informada pela cópia A e não na da cópia B
- **AND** a lista de chamados do mesmo cliente no front da cópia B não mostra esse chamado
- **AND** um chamado aberto na cópia B é triado pelo worker da cópia B

### Requirement: IA fake por padrão
A configuração gerada pela subida SHALL usar a IA em modo `fake`, sem exigir nenhuma chave; o modo `openai` continua disponível por configuração explícita.

#### Scenario: Sem chave de IA
- **GIVEN** nenhuma variável `OPENAI_API_KEY` definida
- **WHEN** a cópia sobe e um chamado é criado
- **THEN** o chamado é triado pelo classificador por palavras-chave e a sugestão de resposta usa o texto fake

### Requirement: Hook ativo após a subida
Num clone novo, depois de `npm run up`, o hook de pre-commit versionado do repositório SHALL estar ativo sem nenhum passo extra.

#### Scenario: Hook configurado pela subida
- **WHEN** `npm run up` termina num clone novo
- **THEN** `git config core.hooksPath` aponta para a pasta versionada de hooks e um commit com erro de tipo é bloqueado

### Requirement: Configuração de cópia obrigatória na inicialização
O ambiente SHALL gerar `PORT`, `UPLOAD_DIR` e `CORS_ORIGIN` para API e worker e `VITE_API_URL` para o front em cada cópia. API e worker SHALL falhar no início com mensagem que indique `npm run up` se qualquer variável necessária à cópia estiver ausente ou inválida; o front SHALL lançar erro claro se `VITE_API_URL` estiver ausente. O parser da configuração da API continua importável sem `.env` e sem lançar erro.

#### Scenario: Variável da cópia ausente na API
- **GIVEN** uma cópia no ar e `UPLOAD_DIR` removida de `api/.env`
- **WHEN** a API é iniciada
- **THEN** o processo termina com código diferente de zero e uma mensagem que indica subir a cópia com `npm run up`

#### Scenario: URL da API ausente no front
- **GIVEN** `VITE_API_URL` ausente da configuração do front
- **WHEN** o módulo de configuração do front é carregado
- **THEN** ele lança `VITE_API_URL ausente: suba a cópia com npm run up`
