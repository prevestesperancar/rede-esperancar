-- Material pode ir para todas as turmas (como já era) ou só para as turmas escolhidas.
-- AlterTable
ALTER TABLE "Material" ADD COLUMN     "todasTurmas" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "_MaterialToTurma" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_MaterialToTurma_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_MaterialToTurma_B_index" ON "_MaterialToTurma"("B");

-- AddForeignKey
ALTER TABLE "_MaterialToTurma" ADD CONSTRAINT "_MaterialToTurma_A_fkey" FOREIGN KEY ("A") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_MaterialToTurma" ADD CONSTRAINT "_MaterialToTurma_B_fkey" FOREIGN KEY ("B") REFERENCES "Turma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

