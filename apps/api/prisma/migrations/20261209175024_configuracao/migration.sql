-- CreateTable
CREATE TABLE "configuracao" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "valor_max_centavos" INTEGER NOT NULL DEFAULT 200000,
    "qtd_max_item" INTEGER NOT NULL DEFAULT 20,
    "maioridade" INTEGER NOT NULL DEFAULT 18,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracao_pkey" PRIMARY KEY ("id")
);
