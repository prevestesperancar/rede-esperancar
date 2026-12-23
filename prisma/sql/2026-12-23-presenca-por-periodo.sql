-- Presença por período (manhã, tarde, noite). Registros antigos ficam com o período vazio (dia todo).
ALTER TABLE "Frequencia" ADD COLUMN "periodo" TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX "Frequencia_estudanteId_turmaId_data_periodo_key" ON "Frequencia"("estudanteId", "turmaId", "data", "periodo");
ALTER TABLE "PresencaFoto" ADD COLUMN "periodo" TEXT NOT NULL DEFAULT '';
DROP INDEX "PresencaFoto_estudanteId_turmaId_dia_key";
CREATE UNIQUE INDEX "PresencaFoto_estudanteId_turmaId_dia_periodo_key" ON "PresencaFoto"("estudanteId", "turmaId", "dia", "periodo");
ALTER TABLE "AvisoPresenca" DROP CONSTRAINT "AvisoPresenca_pkey",
ADD COLUMN "periodo" TEXT NOT NULL DEFAULT '',
ADD CONSTRAINT "AvisoPresenca_pkey" PRIMARY KEY ("turmaId", "dia", "periodo");
