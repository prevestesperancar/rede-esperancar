-- CreateTable
CREATE TABLE "ExameVestibular" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT false,
    "datas" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExameVestibular_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RespostaVestibular" (
    "id" TEXT NOT NULL,
    "inscrito" BOOLEAN,
    "isencao" TEXT,
    "cota" TEXT,
    "fez" BOOLEAN,
    "conceito" TEXT,
    "notas" TEXT,
    "relembrarEm" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "exameId" TEXT NOT NULL,
    "estudanteId" TEXT NOT NULL,

    CONSTRAINT "RespostaVestibular_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AvisoVestibular" (
    "marco" TEXT NOT NULL,
    "enviadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exameId" TEXT NOT NULL,

    CONSTRAINT "AvisoVestibular_pkey" PRIMARY KEY ("exameId","marco")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExameVestibular_tipo_ano_key" ON "ExameVestibular"("tipo", "ano");

-- CreateIndex
CREATE INDEX "RespostaVestibular_estudanteId_idx" ON "RespostaVestibular"("estudanteId");

-- CreateIndex
CREATE UNIQUE INDEX "RespostaVestibular_exameId_estudanteId_key" ON "RespostaVestibular"("exameId", "estudanteId");

-- AddForeignKey
ALTER TABLE "RespostaVestibular" ADD CONSTRAINT "RespostaVestibular_exameId_fkey" FOREIGN KEY ("exameId") REFERENCES "ExameVestibular"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RespostaVestibular" ADD CONSTRAINT "RespostaVestibular_estudanteId_fkey" FOREIGN KEY ("estudanteId") REFERENCES "Estudante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvisoVestibular" ADD CONSTRAINT "AvisoVestibular_exameId_fkey" FOREIGN KEY ("exameId") REFERENCES "ExameVestibular"("id") ON DELETE CASCADE ON UPDATE CASCADE;

