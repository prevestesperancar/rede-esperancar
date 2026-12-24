-- Inscrições dos formulários: seleção, critérios e aviso de aprovação.
-- AlterTable
ALTER TABLE "FormularioCustom" ADD COLUMN     "aviso" JSONB,
ADD COLUMN     "criterios" JSONB,
ADD COLUMN     "inscricao" TEXT;

-- AlterTable
ALTER TABLE "FormularioResposta" ADD COLUMN     "avisadaEm" TIMESTAMP(3),
ADD COLUMN     "decididaEm" TIMESTAMP(3),
ADD COLUMN     "decididaPorId" TEXT,
ADD COLUMN     "situacao" TEXT NOT NULL DEFAULT 'PENDENTE';

