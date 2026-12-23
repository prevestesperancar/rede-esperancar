-- Dias e horários da turma, em formato estruturado. Turmas antigas ficam sem valor até serem editadas.
ALTER TABLE "Turma" ADD COLUMN "horarios" JSONB;
