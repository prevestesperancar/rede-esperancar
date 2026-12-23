-- Drive interno: só cria tabelas novas.
-- CreateTable
CREATE TABLE "ItemDrive" (
    "id" TEXT NOT NULL,
    "pasta" BOOLEAN NOT NULL DEFAULT false,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "chave" TEXT,
    "mime" TEXT,
    "tamanho" INTEGER NOT NULL DEFAULT 0,
    "miniatura" BOOLEAN NOT NULL DEFAULT false,
    "criadoPorId" TEXT,
    "modificadoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modificadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "excluidoEm" TIMESTAMP(3),
    "excluidoPorId" TEXT,
    "nucleoId" TEXT NOT NULL,
    "paiId" TEXT,

    CONSTRAINT "ItemDrive_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VersaoDrive" (
    "id" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "mime" TEXT,
    "tamanho" INTEGER NOT NULL,
    "miniatura" BOOLEAN NOT NULL DEFAULT false,
    "criadoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "itemId" TEXT NOT NULL,

    CONSTRAINT "VersaoDrive_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompartilhamentoDrive" (
    "id" TEXT NOT NULL,
    "papel" TEXT NOT NULL DEFAULT 'LEITOR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "itemId" TEXT NOT NULL,
    "userId" TEXT,

    CONSTRAINT "CompartilhamentoDrive_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FavoritoDrive" (
    "userId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,

    CONSTRAINT "FavoritoDrive_pkey" PRIMARY KEY ("userId","itemId")
);

-- CreateTable
CREATE TABLE "AtividadeDrive" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nucleoId" TEXT NOT NULL,

    CONSTRAINT "AtividadeDrive_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ItemDrive_chave_key" ON "ItemDrive"("chave");

-- CreateIndex
CREATE INDEX "ItemDrive_nucleoId_paiId_idx" ON "ItemDrive"("nucleoId", "paiId");

-- CreateIndex
CREATE INDEX "ItemDrive_paiId_idx" ON "ItemDrive"("paiId");

-- CreateIndex
CREATE UNIQUE INDEX "VersaoDrive_chave_key" ON "VersaoDrive"("chave");

-- CreateIndex
CREATE INDEX "VersaoDrive_itemId_idx" ON "VersaoDrive"("itemId");

-- CreateIndex
CREATE INDEX "CompartilhamentoDrive_userId_idx" ON "CompartilhamentoDrive"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CompartilhamentoDrive_itemId_userId_key" ON "CompartilhamentoDrive"("itemId", "userId");

-- CreateIndex
CREATE INDEX "AtividadeDrive_itemId_idx" ON "AtividadeDrive"("itemId");

-- CreateIndex
CREATE INDEX "AtividadeDrive_nucleoId_createdAt_idx" ON "AtividadeDrive"("nucleoId", "createdAt");

-- AddForeignKey
ALTER TABLE "ItemDrive" ADD CONSTRAINT "ItemDrive_nucleoId_fkey" FOREIGN KEY ("nucleoId") REFERENCES "Nucleo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemDrive" ADD CONSTRAINT "ItemDrive_paiId_fkey" FOREIGN KEY ("paiId") REFERENCES "ItemDrive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersaoDrive" ADD CONSTRAINT "VersaoDrive_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ItemDrive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompartilhamentoDrive" ADD CONSTRAINT "CompartilhamentoDrive_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ItemDrive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompartilhamentoDrive" ADD CONSTRAINT "CompartilhamentoDrive_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FavoritoDrive" ADD CONSTRAINT "FavoritoDrive_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FavoritoDrive" ADD CONSTRAINT "FavoritoDrive_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ItemDrive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

