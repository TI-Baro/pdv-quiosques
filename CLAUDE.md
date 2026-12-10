# CLAUDE.md — PDV Autoatendimento Quinta da Baroneza

Convenções, arquitetura e status do projeto. Leia antes de implementar qualquer etapa.

## Produto (resumo)

Totem de autoatendimento. O **próprio cliente**: (1) lê o código de barras dos itens,
(2) identifica-se e passa por verificação, (3) assina na tela, (4) a venda vai para a
**comanda** dele no **Ti9** (paga depois). Sem operador, sem pagamento no ato.
Supervisores só administram / desbloqueiam situações.

## Arquitetura

- **Monorepo** npm workspaces: `packages/shared` (tipos + schemas Zod + utils),
  `apps/api` (Fastify), `apps/web` (React/Vite — rotas `/totem` e `/painel`).
- **Topologia**: backend central na LAN. Totens são clientes web finos. Se a rede/servidor
  cair, o totem mostra "indisponível, chame atendente" (sem offline-first nesta fase).
- **Ti9** fica atrás da interface `Ti9Adapter`. O **modelo de dados é nosso**; o mapeamento
  do formato do Ti9 vive isolado dentro do adapter. Troca por env `TI9_ADAPTER=mock|real`.
- **Fila de envio ao Ti9**: worker in-process (timer do Node). `ponytail:` teto = instância
  única; upgrade = pg-boss/BullMQ se houver múltiplas instâncias de API.

## Convenções

- **Idioma**: domínio em português (venda, comanda, item, produto, terminal, supervisor);
  código técnico/infra em inglês. Manter consistência.
- **Dinheiro**: sempre inteiro em **centavos**. Nunca float. Formatação só via
  `formatarCentavos` (`@pdv/shared`).
- **Validação**: Zod em `packages/shared`, usado nos dois lados. O backend **recalcula**
  preço/total a partir do catálogo — **nunca** confia em valores vindos do totem.
- **LGPD**: não logar CPF completo (só mascarado para exibir, hash para rate-limit).
  Nunca exibir dados de terceiros nem o conteúdo da comanda. Retenção de assinatura
  configurável.
- **Estilo/UI**: tokens e marca do design system em `apps/web/src/ds` (Verde QB + neutros
  quentes, fontes Mansory/Apparat, botões pílula, sem emoji, voz pt-BR concierge). Escalar
  tipografia/alvos de toque para distância de totem. **Sem Tailwind** (DS é token-based).
- **Testes**: cada etapa termina com testes + lint passando. Lógica não-trivial deixa ao
  menos um teste que falha se ela quebrar.
- Marcar simplificações deliberadas com comentário `ponytail:` (e o teto, se houver).

## Pendências (decidir quando houver Ti9/Authentik — não inventar)

- [ ] **API/doc do Ti9**: formato real de item/cliente/comanda e do lançamento de consumo.
      Hoje só existe `MockTi9Adapter`; o adapter `real` será stub até a doc chegar.
- [ ] **Authentik (OIDC/PKCE)**: issuer, client_id, nome do grupo de supervisor. Em dev,
      login fake por env. Config real por env quando disponível.
- [ ] **Método de verificação de identidade** definitivo. **Decisão atual: identificação é
      opcional** — o totem fecha sem identificar; o CPF é só "CPF na nota" (opcional, sem verificação,
      sem comanda). As rotas `/api/identidade` (CPF + data de nascimento, `IdentityVerifier`) seguem
      prontas para quando a identificação for desenhada. Implicações enquanto opcional:
      (1) venda sem cliente nasce `statusEnvio='aguardando_identificacao'` e **não** entra na fila do Ti9;
      (2) sem idade comprovada, item `restritoIdade` é **bloqueado** (trata como menor) — revisar ao redesenhar.
- [ ] **Limites** (valor máx/venda, qtd máx/item) e **idade mínima** (assumindo 18). Ficam
      em `configuracao`, editáveis no painel.
- [ ] **Empacotamento/lockdown do kiosk** (flags do navegador, auto-start). Etapa final.
- [ ] **Offline-first no totem**: fora de escopo; evolução futura.
- [ ] **Prisma 6 x 7**: fixado no **Prisma 6** estável (o 7 trocou para driver adapters + `prisma.config.ts`, e o `latest`
      do npm aponta para um RC do 8). `npm audit` mostra 4 highs, todas na cadeia do **CLI** `prisma` (`@prisma/config` →
      deepmerge-ts/effect) — dev-only, o `@prisma/client` em runtime não é afetado. Revisitar quando o 7 estabilizar.

## Status das etapas

- [x] **0 — Scaffold**: workspaces, TS, Vite, Vitest, ESLint/Prettier, Docker Compose (db),
      `.env.example`, README, CLAUDE.md, DS copiado para `apps/web/src/ds`. Health check + telas placeholder.
- [x] **1 — Shared + Ti9 mock**: utils compartilhados (money, EAN, CPF com dígitos verificadores, `IdentificadorCliente` Zod);
      `Ti9Adapter` + tipos internos (backend-only, com PII) em `apps/api/src/adapters/ti9`; `MockTi9Adapter` (54 itens EAN válido,
      10 clientes incl. menor, latência/falha por env, idempotência), `RealTi9Adapter` stub, factory por `TI9_ADAPTER`. 27 testes.
- [x] **2 — Catálogo**: Prisma 6 (schema + migration `init_catalogo`), tabelas `produto` + `sincronizacao_catalogo`.
      Sync a partir do Ti9 com merge que preserva flags locais (teste puro), desativação de itens removidos, transação.
      Rotas `/api/catalogo` (listar, busca por EAN, última sync, sincronizar, editar flags), agendador por intervalo (env),
      `db:seed`. Verificado ponta-a-ponta contra o Postgres (incl. preservação de flag no re-sync). 31 testes.
      **Porta do Postgres: 5440** (5432 ocupada por outros projetos na máquina).
- [x] **3 — Carrinho/venda**: `calcularVenda` puro (total do catálogo ignorando o totem, agrupa leituras repetidas,
      distingue **bloqueio** de **liberação pendente**: menor+item restrito, item exige liberação, limite de qtd/valor).
      Tabelas `venda`/`venda_item` (snapshot imutável) + migration. `registrarVenda` grava local (status `pendente`) com
      **idempotência** robusta a corrida (constraint única + P2002). Limites por env (migram p/ tabela na Etapa 8).
      49 testes (incl. 5 de integração contra o Postgres, que pulam sozinhos sem DB). Sem rota pública ainda (precisa da
      identidade da Etapa 5). `calcularIdade` foi para `@pdv/shared`.
- [x] **4 — Fila de envio**: backoff puro (`calcularBackoffMs`/`statusAposFalha`), worker in-process por intervalo
      (`processarFilaUmaVez`): pendente→enviando→enviado/erro, backoff exponencial com teto, reusa `idempotencyKey` no
      envio. `reenviarVenda` (erro→pendente) e `cancelarVenda` (bloqueia se enviado/enviando). Snapshot ganhou
      `produtoTi9Id` + coluna `comprovante_ti9`. 58 testes (fila de integração roda contra o Postgres).
      Vitest com `fileParallelism:false` (int tests compartilham o banco).
- [x] **5 — Identidade**: `iniciarIdentificacao` (acha cliente + comanda aberta, mostra só primeiro nome + CPF mascarado)
      e `verificarIdentidade` (`IdentityVerifier` plugável, default CPF+data de nascimento). Bloqueio por tentativas
      (tabela `tentativa_verificacao` com **hash** do CPF, janela por env). Sessão verificada **server-side** (store em
      memória, TTL) — o totem só recebe token opaco; PII não vai ao cliente. Rotas `/api/identidade` com `@fastify/rate-limit`.
      68 testes.
- [x] **6 — Auth + auditoria + fechamento**: token de terminal (hash sha256, guard `requerTerminal`), supervisor + PIN
      (scrypt, `verificarPinSupervisor`), sessão do painel por cookie assinado (`@fastify/cookie`) com **login fake em dev**
      e stub 501 para OIDC em prod. Auditoria (tabela + `registrarAuditoria`). **Fechamento** `POST /api/vendas`
      (requer terminal): valida sessão + assinatura + PIN, recalcula, grava assinatura (bytea) + **hash SHA-256** do
      comprovante, audita, encerra sessão. Idempotência checada antes da sessão (retry de rede). 79 testes.
- [x] **7 — Totem (UI)**: fluxo completo (atração → carrinho → identificação → verificação → assinatura → resumo → sucesso)
      com os tokens da marca escalados para quiosque. Leitor de código de barras por captura global (sem teclado virtual),
      teclado numérico na tela (CPF + data nasc.), carrinho (soma leitura repetida/±/remover/total), feedback sonoro,
      "Chamar atendente", inatividade ("Ainda está aí?" → cancela), reset total, assinatura (`signature_pad`, bloqueia
      vazia), overlay de PIN de supervisor, provisionamento de token do terminal. Backend de chamados adicionado.
      Verificado e2e por HTTP (busca→identifica→verifica→fecha). 82 testes. Nota: identificação por **CPF** (sócio fica
      para método de verificação futuro, pendência).
- [x] **8 — Painel**: backend `/api/painel/*` (requerSupervisor) — vendas do dia (filtro por status) + reenviar/cancelar,
      chamados + atender, terminais (criar/revogar/regerar token), supervisores + PIN, limites (tabela `configuracao`
      editável, usada no cálculo), auditoria. Rotas mutantes de catálogo agora exigem supervisor. Front do painel:
      login, abas Vendas/Chamados/Catálogo/Terminais/Limites. Verificado por HTTP (incl. 401 sem sessão).
- [x] **9 — Polish**: chamar atendente ponta-a-ponta (totem abre → painel lista/atende), auditoria exposta (endpoint +
      aba no painel), **job de retenção de assinaturas** (LGPD, diário, `RETENCAO_ASSINATURA_DIAS`) com teste de integração.
      83 testes no total.
