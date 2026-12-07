# Contrato da API Specification

## Purpose

Garante que a instalação do harness e a refatoração do legado não mudam nada do que clientes da API observam: rotas, corpos, status, códigos de erro, contas da seed e triagem.

## Requirements

### Requirement: API HTTP inalterada
As rotas, os corpos de requisição e resposta, os status HTTP e os códigos de erro (`{"error": "...", "message": "..."}`) da API SHALL permanecer exatamente como no repositório base, inclusive a ordem das verificações (ex.: 401 sem token antes de 403/404; 403 para cliente em `suggest-reply` antes de buscar o chamado).

#### Scenario: Suíte caixa-preta do repositório base
- **GIVEN** uma cópia no ar via `npm run up`, sem chave de IA
- **WHEN** a suíte `blackbox/` do repositório base roda com `API_URL=<API da cópia> npm test`
- **THEN** todos os testes passam, para cada uma das duas cópias simultâneas

### Requirement: Contas da seed preservadas
A seed SHALL continuar criando `admin@balcao.dev`/`Admin@123` (admin), `agente@balcao.dev`/`Agente@123` (agent) e `cliente@balcao.dev`/`Cliente@123` (customer), com os mesmos nomes e os mesmos chamados de exemplo.

#### Scenario: Login das contas
- **WHEN** cada conta faz `POST /api/auth/login` com sua senha
- **THEN** a resposta é 200 com `token` e `user` com o papel correspondente

### Requirement: Triagem fake e worker separado
A triagem SHALL continuar sendo feita por um processo worker separado da API, classificando por palavras-chave no modo `fake` padrão, com `[falha-ia]` no título levando a `triageStatus: "failed"`.

#### Scenario: Chamado triado pelo worker
- **WHEN** um cliente cria um chamado com título "Fatura em dobro, urgente"
- **THEN** em até 15 segundos `GET /api/tickets/:id` mostra `category: "billing"`, `priority: "urgent"` e `triageStatus: "done"`

### Requirement: Pastas e entradas fixas
As pastas e entradas `api/src/main.ts`, `api/src/config/`, `api/src/domain/`, `api/src/http/`, `api/src/services/`, `api/src/repositories/`, `api/src/integrations/`, `api/src/jobs/triage-worker.ts`, `web/src/`, `web/src/main.tsx` e o padrão `api/src/**/*.test.ts` SHALL continuar existindo nos mesmos caminhos; a stack (Express, Prisma, Postgres, React, Vite) SHALL ser mantida.

#### Scenario: Conferência de caminhos
- **WHEN** `ls -d api/src/config api/src/domain api/src/http api/src/services api/src/repositories api/src/integrations api/src/main.ts api/src/jobs/triage-worker.ts web/src web/src/main.tsx` é executado
- **THEN** todos os caminhos existem
