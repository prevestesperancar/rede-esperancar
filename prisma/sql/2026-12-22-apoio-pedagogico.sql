-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'APOIO_PEDAGOGICO';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "areasPedagogicas" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "GaleriaEvento" ADD COLUMN     "criadoPorId" TEXT;

-- AlterTable
ALTER TABLE "Material" ADD COLUMN     "criadoPorId" TEXT;

-- AlterTable
ALTER TABLE "Aviso" ADD COLUMN     "criadoPorId" TEXT;

-- AlterTable
ALTER TABLE "Evento" ADD COLUMN     "criadoPorId" TEXT;

-- AlterTable
ALTER TABLE "Monitoria" ADD COLUMN     "criadoPorId" TEXT;

