-- CreateTable
CREATE TABLE "venda" (
    "id" TEXT NOT NULL,
    "terminal_id" TEXT NOT NULL,
    "cliente_ref" TEXT NOT NULL,
    "cliente_nome_primeiro" TEXT NOT NULL,
    "cliente_cpf_mascarado" TEXT NOT NULL,
    "comanda_id" TEXT NOT NULL,
    "total_centavos" INTEGER NOT NULL,
    "status_envio" TEXT NOT NULL DEFAULT 'pendente',
    "idempotency_key" TEXT NOT NULL,
    "hash_comprovante" TEXT,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "proxima_tentativa_em" TIMESTAMP(3),
    "erro_msg" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enviado_em" TIMESTAMP(3),

    CONSTRAINT "venda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venda_item" (
    "id" TEXT NOT NULL,
    "venda_id" TEXT NOT NULL,
    "produto_id" TEXT NOT NULL,
    "nome_snapshot" TEXT NOT NULL,
    "preco_centavos_snapshot" INTEGER NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "restrito_idade_snapshot" BOOLEAN NOT NULL,

    CONSTRAINT "venda_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "venda_idempotency_key_key" ON "venda"("idempotency_key");

-- CreateIndex
CREATE INDEX "venda_status_envio_idx" ON "venda"("status_envio");

-- AddForeignKey
ALTER TABLE "venda_item" ADD CONSTRAINT "venda_item_venda_id_fkey" FOREIGN KEY ("venda_id") REFERENCES "venda"("id") ON DELETE CASCADE ON UPDATE CASCADE;
