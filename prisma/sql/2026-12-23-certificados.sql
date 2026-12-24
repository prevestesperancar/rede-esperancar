-- CreateTable
CREATE TABLE "AssinaturaCertificado" (
    "id" TEXT NOT NULL,
    "nucleoId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cargo" TEXT NOT NULL,
    "imagem" TEXT NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criadaPor" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssinaturaCertificado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Certificado" (
    "id" TEXT NOT NULL,
    "nucleoId" TEXT NOT NULL,
    "lote" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "localData" TEXT NOT NULL,
    "pessoaId" TEXT,
    "assinaturaId" TEXT,
    "criadoPor" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Certificado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssinaturaCertificado_nucleoId_idx" ON "AssinaturaCertificado"("nucleoId");

-- CreateIndex
CREATE INDEX "Certificado_nucleoId_createdAt_idx" ON "Certificado"("nucleoId", "createdAt");

-- CreateIndex
CREATE INDEX "Certificado_lote_idx" ON "Certificado"("lote");

-- AddForeignKey
ALTER TABLE "AssinaturaCertificado" ADD CONSTRAINT "AssinaturaCertificado_nucleoId_fkey" FOREIGN KEY ("nucleoId") REFERENCES "Nucleo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Certificado" ADD CONSTRAINT "Certificado_nucleoId_fkey" FOREIGN KEY ("nucleoId") REFERENCES "Nucleo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Certificado" ADD CONSTRAINT "Certificado_assinaturaId_fkey" FOREIGN KEY ("assinaturaId") REFERENCES "AssinaturaCertificado"("id") ON DELETE SET NULL ON UPDATE CASCADE;

