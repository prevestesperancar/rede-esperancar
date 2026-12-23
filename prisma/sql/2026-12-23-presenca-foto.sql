-- Presença com foto: tabelas novas e duas colunas novas (desligadas por padrão).
-- AlterTable
ALTER TABLE "Turma" ADD COLUMN     "presencaFoto" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ItemDrive" ADD COLUMN     "sistema" TEXT;

-- CreateTable
CREATE TABLE "TextoAutorizacao" (
    "id" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "criadoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TextoAutorizacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutorizacaoFoto" (
    "id" TEXT NOT NULL,
    "aceitaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revogadaEm" TIMESTAMP(3),
    "estudanteId" TEXT NOT NULL,
    "textoId" TEXT NOT NULL,

    CONSTRAINT "AutorizacaoFoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PresencaFoto" (
    "id" TEXT NOT NULL,
    "dia" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estudanteId" TEXT NOT NULL,
    "turmaId" TEXT NOT NULL,
    "salaId" TEXT,
    "selfieId" TEXT,

    CONSTRAINT "PresencaFoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiaSemAula" (
    "dia" TEXT NOT NULL,
    "turmaId" TEXT NOT NULL,

    CONSTRAINT "DiaSemAula_pkey" PRIMARY KEY ("turmaId","dia")
);

-- CreateTable
CREATE TABLE "AvisoPresenca" (
    "dia" TEXT NOT NULL,
    "enviadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "turmaId" TEXT NOT NULL,

    CONSTRAINT "AvisoPresenca_pkey" PRIMARY KEY ("turmaId","dia")
);

-- CreateTable
CREATE TABLE "AssinaturaPush" (
    "id" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "AssinaturaPush_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AutorizacaoFoto_estudanteId_textoId_key" ON "AutorizacaoFoto"("estudanteId", "textoId");

-- CreateIndex
CREATE INDEX "PresencaFoto_turmaId_dia_idx" ON "PresencaFoto"("turmaId", "dia");

-- CreateIndex
CREATE UNIQUE INDEX "PresencaFoto_estudanteId_turmaId_dia_key" ON "PresencaFoto"("estudanteId", "turmaId", "dia");

-- CreateIndex
CREATE UNIQUE INDEX "AssinaturaPush_endpoint_key" ON "AssinaturaPush"("endpoint");

-- CreateIndex
CREATE INDEX "AssinaturaPush_userId_idx" ON "AssinaturaPush"("userId");

-- AddForeignKey
ALTER TABLE "AutorizacaoFoto" ADD CONSTRAINT "AutorizacaoFoto_estudanteId_fkey" FOREIGN KEY ("estudanteId") REFERENCES "Estudante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutorizacaoFoto" ADD CONSTRAINT "AutorizacaoFoto_textoId_fkey" FOREIGN KEY ("textoId") REFERENCES "TextoAutorizacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresencaFoto" ADD CONSTRAINT "PresencaFoto_estudanteId_fkey" FOREIGN KEY ("estudanteId") REFERENCES "Estudante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresencaFoto" ADD CONSTRAINT "PresencaFoto_turmaId_fkey" FOREIGN KEY ("turmaId") REFERENCES "Turma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresencaFoto" ADD CONSTRAINT "PresencaFoto_salaId_fkey" FOREIGN KEY ("salaId") REFERENCES "ItemDrive"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresencaFoto" ADD CONSTRAINT "PresencaFoto_selfieId_fkey" FOREIGN KEY ("selfieId") REFERENCES "ItemDrive"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiaSemAula" ADD CONSTRAINT "DiaSemAula_turmaId_fkey" FOREIGN KEY ("turmaId") REFERENCES "Turma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvisoPresenca" ADD CONSTRAINT "AvisoPresenca_turmaId_fkey" FOREIGN KEY ("turmaId") REFERENCES "Turma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssinaturaPush" ADD CONSTRAINT "AssinaturaPush_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

