# Arquitetura do Balcão

O desenho separa transporte HTTP, regras de negócio, persistência e integrações. `api/src/main.ts` compõe os serviços da API; `api/src/jobs/triage-worker.ts` compõe e executa o worker de triagem como processo separado.

```text
main.ts ──▶ config/env.ts
   │
   ├──▶ http/app.ts ──▶ http/routes/* ──▶ services/*
   │                                          │
   │                                          ├──▶ repositories/* ──▶ Prisma/Postgres
   │                                          ├──▶ integrations/ai-client.ts
   │                                          └──▶ domain/*
   └──▶ jobs/triage-worker.ts ──▶ triage-service ──▶ repositories/* / integrations/*
```

## Responsabilidade por camada

- `api/src/config/`: único ponto de leitura de `process.env`; `config/env.ts` converte valores de ambiente sem lançar erro. `config/required.ts` valida `PORT`, `UPLOAD_DIR` e `CORS_ORIGIN` na inicialização da API e do worker e orienta subir a cópia com `npm run up` quando algum faltar. Os demais padrões preservam o modo fake e os valores de desenvolvimento.
- `api/src/domain/`: tipos sem dependência de Express ou Prisma e `AppError` para erros do domínio.
- `api/src/http/`: app Express, autenticação, rotas e tradução dos erros. As rotas recebem serviços e não importam Prisma nem repositórios.
- `api/src/services/`: regras de negócio. Dependem de contratos de repositório, domínio e integrações, sem conhecer Express, Multer ou HTTP.
- `api/src/repositories/`: implementações de persistência e único local que importa `@prisma/client`.
- `api/src/integrations/`: integrações externas; o pacote `openai` fica somente em `ai-client.ts`, com modo fake padrão.
- `api/src/jobs/triage-worker.ts`: entrada própria do processo worker; não é embutido na API.
- `web/src/config/`: leitura de `import.meta.env`; o restante do front não importa arquivos da API.

## Como adicionar uma rota sem cruzar camadas

1. Crie a rota como factory em `api/src/http/routes/` e receba nela o serviço necessário.
2. Coloque a regra de negócio em `api/src/services/`; mantenha validação HTTP e serialização na rota.
3. Se precisar de persistência, acrescente a operação em `api/src/repositories/` e exponha um contrato tipado para o serviço.
4. Injete o serviço ao compor `createApp` em `api/src/main.ts`; não crie cliente Prisma na rota ou no serviço.
5. Use `AppError` de `api/src/domain/errors.ts` para falhas de negócio. Preserve rotas, corpos, status, códigos, mensagens e a ordem de autenticação/autorização esperada pela suíte `blackbox/`.

Os testes unitários ficam junto ao código, em `api/src/**/*.test.ts`, e usam dependências simuladas para não precisar do Postgres. O gate G3 conserva esse padrão.
