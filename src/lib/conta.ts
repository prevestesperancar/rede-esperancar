import { prisma } from "@/lib/prisma";

// Acha a conta pelo e-mail sem depender de maiúsculas; o endereço idêntico tem prioridade.
export async function buscarContaPorEmail(email: string) {
  const limpo = email.trim();
  const exata = await prisma.user.findUnique({ where: { email: limpo } });
  if (exata) return exata;
  const parecida = await prisma.user.findFirst({
    where: { email: { equals: limpo, mode: "insensitive" } },
    orderBy: { createdAt: "asc" },
  });
  // O banco pode tratar "_" e "%" como curingas nessa busca; confere de novo aqui.
  return parecida?.email.toLowerCase() === limpo.toLowerCase() ? parecida : null;
}
