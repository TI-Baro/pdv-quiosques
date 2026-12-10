-- CreateTable
CREATE TABLE "tentativa_verificacao" (
    "id" TEXT NOT NULL,
    "cpf_hash" TEXT NOT NULL,
    "terminal_id" TEXT NOT NULL,
    "sucesso" BOOLEAN NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tentativa_verificacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tentativa_verificacao_cpf_hash_criado_em_idx" ON "tentativa_verificacao"("cpf_hash", "criado_em");
