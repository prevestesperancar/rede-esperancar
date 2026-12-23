-- CreateTable
CREATE TABLE "CodigoAcesso" (
    "userId" TEXT NOT NULL,
    "codigoHash" TEXT NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "enviadoEm" TIMESTAMP(3) NOT NULL,
    "enviosDia" INTEGER NOT NULL DEFAULT 1,
    "diaEnvios" TEXT NOT NULL,

    CONSTRAINT "CodigoAcesso_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "CodigoAcesso" ADD CONSTRAINT "CodigoAcesso_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

