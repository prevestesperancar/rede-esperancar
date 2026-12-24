-- AlterTable
ALTER TABLE "FormularioResposta" ADD COLUMN     "arquivadaEm" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ItemDrive" ADD COLUMN     "estudanteId" TEXT,
ADD COLUMN     "respostaId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ItemDrive_estudanteId_key" ON "ItemDrive"("estudanteId");

-- CreateIndex
CREATE INDEX "ItemDrive_respostaId_idx" ON "ItemDrive"("respostaId");

-- AddForeignKey
ALTER TABLE "ItemDrive" ADD CONSTRAINT "ItemDrive_estudanteId_fkey" FOREIGN KEY ("estudanteId") REFERENCES "Estudante"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemDrive" ADD CONSTRAINT "ItemDrive_respostaId_fkey" FOREIGN KEY ("respostaId") REFERENCES "FormularioResposta"("id") ON DELETE SET NULL ON UPDATE CASCADE;

