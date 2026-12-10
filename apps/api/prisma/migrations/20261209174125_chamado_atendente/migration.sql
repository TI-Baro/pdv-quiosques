-- CreateTable
CREATE TABLE "chamado_atendente" (
    "id" TEXT NOT NULL,
    "terminal_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'aberto',
    "motivo" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atendido_em" TIMESTAMP(3),
    "atendido_por" TEXT,

    CONSTRAINT "chamado_atendente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "chamado_atendente_status_idx" ON "chamado_atendente"("status");
