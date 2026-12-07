# Registro de incidentes Specification

## Purpose

Mostra o harness aprendendo com os erros dos agentes: cada erro real vira uma mudança no harness (gate, hook, script ou documento) rastreável por commit.

## Requirements

### Requirement: Registro versionado de incidentes
O repositório SHALL ter `docs/incidentes.md` com pelo menos três entradas de erros reais cometidos pelos agentes usados neste trabalho (Codex, Claude Code ou outro), sem incidentes inventados.

#### Scenario: Quantidade mínima
- **WHEN** `docs/incidentes.md` é aberto
- **THEN** ele contém pelo menos três entradas

### Requirement: Estrutura de cada entrada
Cada entrada SHALL dizer o agente, o que aconteceu (sintoma e causa), qual mudança no harness impede a repetição (gate, hook, script ou documento, com o caminho do arquivo) e o hash do commit dessa mudança.

#### Scenario: Hash verificável
- **WHEN** `git show --stat <hash>` é executado para o hash de qualquer entrada
- **THEN** o commit existe no histórico da main e altera arquivos do harness (`scripts/`, `.githooks/`, configuração de gates, `AGENTS.md`, `CLAUDE.md` ou `docs/`)
