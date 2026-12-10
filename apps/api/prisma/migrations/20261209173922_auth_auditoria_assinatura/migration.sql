-- CreateTable
CREATE TABLE "terminal" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "local" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "token_hash" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revogado_em" TIMESTAMP(3),

    CONSTRAINT "terminal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisor" (
    "id" TEXT NOT NULL,
    "authentik_sub" TEXT,
    "nome" TEXT NOT NULL,
    "pin_hash" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supervisor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assinatura" (
    "id" TEXT NOT NULL,
    "venda_id" TEXT NOT NULL,
    "imagem" BYTEA NOT NULL,
    "formato" TEXT NOT NULL DEFAULT 'image/png',
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assinatura_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "terminal_id" TEXT,
    "venda_id" TEXT,
    "cliente_ref" TEXT,
    "supervisor_id" TEXT,
    "payload" JSONB,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "terminal_token_hash_key" ON "terminal"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "supervisor_authentik_sub_key" ON "supervisor"("authentik_sub");

-- CreateIndex
CREATE UNIQUE INDEX "assinatura_venda_id_key" ON "assinatura"("venda_id");

-- CreateIndex
CREATE INDEX "auditoria_tipo_criado_em_idx" ON "auditoria"("tipo", "criado_em");

-- AddForeignKey
ALTER TABLE "assinatura" ADD CONSTRAINT "assinatura_venda_id_fkey" FOREIGN KEY ("venda_id") REFERENCES "venda"("id") ON DELETE CASCADE ON UPDATE CASCADE;
