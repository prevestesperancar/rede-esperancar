import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { NUCLEO_CAMPOS_PRIVADOS } from "@/lib/nucleo-campos";

function criarCliente() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  // Links internos do núcleo ficam fora de toda consulta que não os peça com `select`.
  return new PrismaClient({ adapter, omit: { nucleo: NUCLEO_CAMPOS_PRIVADOS, estudante: { documentos: true } } });
}

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof criarCliente> | undefined;
};

export const prisma = globalForPrisma.prisma ?? criarCliente();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
