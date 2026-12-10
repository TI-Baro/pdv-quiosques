# PDV Autoatendimento — Quinta da Baroneza

Totem de autoatendimento para lançamento de consumo na comanda do cliente (Ti9),
sem operador e sem pagamento no ato. O cliente lê os itens, identifica-se, assina
na tela e a venda é enviada para a comanda. Supervisores administram pelo painel.

## Stack

- **Monorepo** npm workspaces: `apps/api`, `apps/web`, `packages/shared`
- **Backend**: Node + TypeScript + Fastify + Prisma + PostgreSQL
- **Frontend**: React + TypeScript + Vite (rota `/totem` em modo quiosque, rota `/painel` para supervisores)
- **Testes**: Vitest (back e front)
- **Integração Ti9**: atrás da interface `Ti9Adapter` (implementação `mock` nesta fase)

## Pré-requisitos

- Node >= 20 (testado com 22)
- Docker + Docker Compose (para o Postgres)

## Rodando localmente

```bash
# 1. Variáveis de ambiente
cp .env.example .env

# 2. Dependências (instala todos os workspaces)
npm install

# 3. Banco (Postgres em container, porta 5440 no host)
docker compose up -d db

# 4. Migrations + client do Prisma
npm run prisma:migrate -w @pdv/api     # aplica as migrations
npm run db:seed -w @pdv/api            # popula o catálogo a partir do mock Ti9

# 5. Backend  (http://localhost:3333)
npm run dev:api

# 6. Frontend (http://localhost:5173) — em outro terminal
npm run dev:web
```

> O Postgres do projeto roda na porta **5440** do host (a 5432 costuma estar
> ocupada por outros bancos). Veja `docker-compose.yml` e `DATABASE_URL`.

- Totem: http://localhost:5173/totem
- Painel: http://localhost:5173/painel

### Primeiro uso (dev)

1. Abra o **painel** (`/painel`) e clique **Entrar** (login fake de dev — `AUTH_FAKE_LOGIN=true`).
2. Aba **Limites** → defina seu **PIN** de liberação (para autorizar itens no totem).
3. Aba **Terminais** → crie um terminal e **copie o token** (mostrado uma única vez).
4. Abra o **totem** (`/totem`), cole o token na tela de configuração.
5. No totem: leia os EANs do catálogo (ver `/painel` → Catálogo), identifique-se com um
   CPF de teste (ex.: `111.444.777-35`, nascimento `12/03/1985`), assine e confirme.

> O envio ao Ti9 é simulado (mock). Para exercitar a fila de reenvio, use
> `TI9_MOCK_FALHA_PCT` no `.env` e acompante em `/painel` → Vendas.

## Scripts (na raiz)

| Comando | O que faz |
|---|---|
| `npm test` | Roda os testes de todos os workspaces |
| `npm run build` | Typecheck/build de todos os workspaces |
| `npm run lint` | ESLint no monorepo |
| `npm run format` | Prettier |

## Modo quiosque (produção no totem)

Navegador (Chrome/Edge) em `--kiosk` apontando para `http://<servidor>/totem`.
O backend é central na LAN do clube; os totens são clientes finos. Detalhes de
lockdown e empacotamento entram nas etapas finais (ver `CLAUDE.md`).

Convenções, arquitetura e status de cada etapa: ver [CLAUDE.md](./CLAUDE.md).
