/*
  Warnings:

  - Added the required column `produto_ti9_id` to the `venda_item` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "venda" ADD COLUMN     "comprovante_ti9" TEXT;

-- AlterTable
ALTER TABLE "venda_item" ADD COLUMN     "produto_ti9_id" TEXT NOT NULL;
