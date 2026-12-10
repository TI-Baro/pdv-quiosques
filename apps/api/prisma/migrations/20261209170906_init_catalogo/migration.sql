-- CreateTable
CREATE TABLE "produto" (
    "id" TEXT NOT NULL,
    "ti9_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "preco_centavos" INTEGER NOT NULL,
    "codigo_barras" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "restrito_idade" BOOLEAN NOT NULL DEFAULT false,
    "exige_liberacao" BOOLEAN NOT NULL DEFAULT false,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "produto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sincronizacao_catalogo" (
    "id" TEXT NOT NULL,
    "iniciada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "concluida_em" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "qtd_itens" INTEGER NOT NULL DEFAULT 0,
    "erro" TEXT,

    CONSTRAINT "sincronizacao_catalogo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "produto_ti9_id_key" ON "produto"("ti9_id");

-- CreateIndex
CREATE UNIQUE INDEX "produto_codigo_barras_key" ON "produto"("codigo_barras");

-- CreateIndex
CREATE INDEX "produto_ativo_idx" ON "produto"("ativo");
