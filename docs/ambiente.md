# Ambiente local por cópia

O ambiente é local e isolado por checkout. Pré-requisitos: Git, Node.js LTS 22 ou superior, npm, Docker e Docker Compose funcionando no mesmo shell. No Windows, abra o repositório no WSL; se `docker` não existir nesse Ubuntu, habilite a integração da distro em **Docker Desktop → Settings → Resources → WSL integration** e confirme no WSL com `docker --version` e `docker compose version`.

## Subir e derrubar

Na raiz de um clone Git, execute:

```sh
npm run up
```

O comando verifica os pré-requisitos, instala dependências por `npm ci` quando os lockfiles mudam ou os módulos faltam, configura o hook, aloca portas livres, sobe o Postgres, gera configuração local, gera o Prisma Client, aplica migrations e carrega a seed. Depois inicia API, worker e front e espera a verificação de saúde de cada serviço.

A saída informa o endereço da API, o endereço do front, a URL/porta e o projeto Docker do banco, a pasta de anexos e a pasta de logs. O primeiro checkout usa normalmente as portas API 4000, front 5173 e banco 5432; se ocupadas, o alocador procura portas seguintes até 200 posições acima da base. O endereço real é sempre o que o comando imprimiu.

O estado privado da cópia fica em `.balcao/estado.json`; logs ficam em `.balcao/logs/`, anexos em `.balcao/uploads/` e hashes de lockfile em `.balcao/stamps/`. `api/.env` e `web/.env.local` são gerados em cada subida e ignorados pelo Git. Não os edite à mão: `npm run up` escreve `DATABASE_URL`, `PORT`, `UPLOAD_DIR`, `CORS_ORIGIN` e `VITE_API_URL` de acordo com aquela cópia. `AI_MODE` continua `fake` por padrão.

A seed pode ser executada novamente: as contas usam upsert e os chamados de exemplo só são criados quando ainda não existem. Assim, rodar `npm run up` pela segunda vez mantém as contas e não duplica os dados iniciais.

Para conferir os títulos da seed diretamente no PostgreSQL, use literais de texto entre aspas simples (aspas duplas delimitam identificadores):

```sql
SELECT title, count(*)
FROM "Ticket"
WHERE title IN (
  'Não consigo emitir a segunda via do boleto',
  'Erro ao salvar o perfil',
  'Dúvida sobre troca de senha'
)
GROUP BY title
ORDER BY title;
```

Para parar somente a cópia atual:

```sh
npm run down
```

O comando encerra os grupos de processos guardados no estado daquela raiz e derruba somente o projeto Compose daquela cópia. Não remove o volume do banco, os anexos, `api/.env` nem `web/.env.local`; esses arquivos de configuração persistem para a próxima subida. Não encerre processos por porta nem use `docker compose down` sem o projeto da cópia.

## Duas worktrees

Dentro do primeiro checkout, crie uma segunda worktree e suba nela:

```sh
git worktree add ../copia-b
cd ../copia-b
npm run up
```

Cada raiz tem identidade e projeto Docker próprios, reserva as portas registradas nas outras worktrees, gera o seu `.env`, configura o CORS e a URL do Vite para a própria API, guarda anexos sob a própria `.balcao/uploads/` e inicia seu próprio worker. Consulte a saída de cada `npm run up`; não presuma números de porta. Para parar B, execute `npm run down` dentro de B; isso não afeta A.

Os caminhos impressos são do sistema em que o comando foi executado. Se a saída mostrar `/tmp/...` ou `/mnt/...` no WSL, inspecione anexos e logs num shell WSL (por exemplo, `ls -la /tmp/copia-a/.balcao/uploads`), não no PowerShell do Windows.

## Testes

Os testes unitários da API fazem parte de `npm run gates` e não exigem banco. Os testes de integração, fora do gate, estão configurados por `api/vitest.integration.config.mts` e precisam de um banco de teste apontado por `DATABASE_URL_TEST`.

A suíte caixa-preta é executada contra uma API e um worker já no ar. Para reproduzir o contrato do repositório base:

```sh
cd base-oficial/blackbox && npm ci
API_URL=http://localhost:4000 npm test
```

Execute os comandos a partir do diretório que contém o clone `base-oficial`. Substitua a URL de exemplo pelo endereço API impresso por `npm run up`. Para validar duas cópias, execute o último comando uma vez para cada URL.

## Diagnóstico

- Se `docker --version` ou `docker compose version` falhar, confira se o daemon está ativo; no WSL, habilite a integração da distro no Docker Desktop e repita os dois comandos.
- Se a subida informar que uma API, o front ou o worker não ficou saudável, consulte o arquivo correspondente em `.balcao/logs/` e repita `npm run up` após corrigir a causa.
- Se uma porta da cópia mudar entre subidas, use os endereços impressos novamente. A URL de API do front e a origem CORS são regeneradas juntas.
- `npm run down` para processos e containers da cópia, mas mantém banco e anexos para a próxima subida.

## Desenvolvimento no Windows (WSL)

Use a distribuição WSL 2 onde o Docker Desktop tem integração habilitada. Confirme no shell WSL com `docker --version` e `docker compose version`; se o comando não existir, habilite a distribuição em Docker Desktop → Settings → Resources → WSL integration.

Ao gerar Markdown pelo shell, use heredoc literal ou patch para preservar crases. Em shells aninhados, confira o quoting de `$` e crases para o shell interno. Para testar o hook, execute os `printf` literais diretamente no shell do clone, sem quoting aninhado.

Para abrir o PostgreSQL da cópia, substitua `<projeto>` pelo nome de projeto Docker que `npm run up` imprimiu e execute `docker compose -p <projeto> exec db psql -U balcao -d balcao` no mesmo diretório do checkout. Cole consultas SQL no prompt do `psql`; isso evita encaminhar aspas e acentos por uma string de shell aninhada.

O verificador de fluxo visual `node scripts/ambiente/browser-flow-check.mjs` acessa o Chrome via DevTools Protocol. No Windows, inicie o Chrome com `--remote-debugging-port=9222` e execute o verificador no host que consegue acessar essa porta; esse passo é apenas para a verificação visual, não para subir o Balcão.
