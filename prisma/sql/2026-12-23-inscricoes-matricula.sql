-- Aprovação da inscrição: matrícula do estudante na turma; capa do formulário.
-- AlterTable
ALTER TABLE "FormularioCustom" ADD COLUMN     "capaUrl" TEXT;

-- AlterTable
ALTER TABLE "FormularioResposta" ADD COLUMN     "matriculaId" TEXT,
ADD COLUMN     "matriculaNova" BOOLEAN NOT NULL DEFAULT false;

-- Formulários já criados pelo modelo de estudantes também passam a aparecer em Inscrições.
UPDATE "FormularioCustom" SET "inscricao" = 'ESTUDANTES' WHERE "inscricao" IS NULL AND "campos" LIKE '%"id":"s-identificacao"%' AND "campos" LIKE '%"id":"lgpd"%';
