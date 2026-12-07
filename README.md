# Balcão

Central de chamados com API Express + Prisma + Postgres, front React + Vite e worker de triagem em processo separado.

## Como rodar

Pré-requisitos: Linux ou macOS, Git, Node.js LTS 22 ou superior, Docker e Docker Compose. No Windows, use WSL com a integração Docker habilitada para a distro.

Na raiz de um clone, um comando instala conforme os lockfiles, migra e semeia o banco e inicia API, worker e front:

```sh
npm run up
```

A saída informa os endereços da API e do front, o banco e projeto Docker daquela cópia, a pasta de anexos e a pasta de logs. Exemplo real; portas e caminhos podem variar:

```text
Balcão no ar (cópia harness-balcao-gates-34908bff)
  API:     http://localhost:4000
  Front:   http://localhost:5173
  Banco:   postgresql://balcao:***@localhost:5432/balcao (projeto Docker balcao-harness-balcao-gates-34908bff)
  Anexos:  /tmp/harness-balcao-gates/.balcao/uploads
  Logs:    /tmp/harness-balcao-gates/.balcao/logs
  Derrubar: npm run down
```

Rodar `npm run up` novamente mantém as contas da seed e não duplica os chamados iniciais. Para parar somente essa cópia, execute:

```sh
npm run down
```

Rode todos os gates antes de concluir uma mudança:

```sh
npm run gates
```

O ambiente e as decisões de isolamento estão em [docs/ambiente.md](docs/ambiente.md); a arquitetura está em [docs/arquitetura.md](docs/arquitetura.md).

## Contas da seed

| Papel | E-mail | Senha |
| --- | --- | --- |
| Admin | `admin@balcao.dev` | `Admin@123` |
| Atendente | `agente@balcao.dev` | `Agente@123` |
| Cliente | `cliente@balcao.dev` | `Cliente@123` |

A IA usa o classificador fake por padrão e não precisa de chave.

## Gates

`npm run gates` executa G1–G13, coleta todas as falhas e imprime uma linha `ID arquivo` por violação. G1–G10 são as invariantes do projeto; G11–G13 são regras próprias do Balcão.

| Regra | Verificação | Configuração |
| --- | --- | --- |
| G1 — tipos na API e web | TypeScript (`tsc --noEmit`) | `api/tsconfig.json`, `web/tsconfig.json` |
| G2 — lint sem erro/warning, unused e `any` | ESLint | `eslint.config.mjs` |
| G3 — testes unitários da API | Vitest | `api/vitest.config.mts` |
| G4 — HTTP sem Prisma/repositórios | dependency-cruiser + coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` |
| G5 — ambiente lido em config | coletor AST | `scripts/gates/checks/fonte.mjs` |
| G6 — serviços sem HTTP | dependency-cruiser + coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` |
| G7 — OpenAI somente em integrações | dependency-cruiser + coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` |
| G8 — web sem imports da API | dependency-cruiser + coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` |
| G9 — sem ciclos de import | dependency-cruiser + coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` |
| G10 — sem arquivo/export/dependência sem uso | Knip | `api/knip.json`, `web/knip.json` |
| G11 — Prisma somente em repositórios | dependency-cruiser + coletor AST | `.dependency-cruiser.cjs`, `scripts/gates/checks/fonte.mjs` |
| G12 — sem URL, porta ou caminho local fixo | coletor AST | `scripts/gates/checks/fonte.mjs` |
| G13 — instruções verificáveis | verificador local | `scripts/gates/checks/g13-agents.mjs` |

G11 protege a camada de persistência: worker e seed usam os repositórios compartilhados. G12 protege o isolamento entre worktrees, que precisam de endereços e anexos próprios. G13 barra caminhos e comandos quebrados nas instruções dos agentes. O detalhe das regras, das exceções de escopo e do hook está em [docs/gates.md](docs/gates.md).

Para aplicar e desfazer os exemplos versionados das regras próprias:

```sh
npm run gates:exemplos
```

Esse comando cobre G11 (`scripts/gates/exemplos/G11-worker-com-prisma/`), G12 (`G12-url-fixa-no-front/` e `G12-pasta-tmp-na-api/`) e G13 (`G13-agents-cita-caminho-inexistente/`). As variações de G1–G11 rodam com `npm run gates:exemplos -- --variacoes`, incluindo import Prisma plantado em `api/prisma/`. Dependency-cruiser analisa `api/src`, `api/prisma`, `api/test`, `web/src` e `web/vite.config.ts`; `node_modules` permanece como alvo de resolução de imports, sem ser percorrido. O coletor AST complementa imports no código-fonte da API e do front. Para testar o kit original do repositório base, com ambiente preparado e Git limpo:

```sh
bash kit-gates/verificar.sh . "npm run gates"
```

## Decisões

Cada raiz recebe portas livres, um projeto Compose/Postgres e worker próprios; o estado e os anexos ficam em `.balcao/`. `CORS_ORIGIN` e `VITE_API_URL` são gerados para que cada front converse com a API da própria cópia. O legado foi corrigido separando HTTP, serviços e repositórios, centralizando ambiente em config, isolando OpenAI e removendo ciclos, tipos incorretos e código/dependências sem uso. A API e as contas existentes foram preservadas e verificadas pela suíte caixa-preta do repositório base.

`AGENTS.md` é o índice curto para subir, parar e validar o projeto. `CLAUDE.md` aponta para ele; arquitetura, ambiente e gates têm documentação detalhada, e G13 verifica as referências do guia.

Registro dos erros reais e das correções do harness: [docs/incidentes.md](docs/incidentes.md).
