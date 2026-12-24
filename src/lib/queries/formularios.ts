import { prisma } from "@/lib/prisma";

export async function getFormulariosDoNucleo(nucleoId: string) {
  return prisma.formularioCustom.findMany({
    where: { nucleoId },
    include: { _count: { select: { respostas: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function getFormularioDetalhe(formularioId: string, nucleoId: string) {
  return prisma.formularioCustom.findFirst({
    where: { id: formularioId, nucleoId },
    include: { respostas: { orderBy: { createdAt: "desc" } } },
  });
}

export async function getFormularioPublico(formularioId: string) {
  return prisma.formularioCustom.findUnique({
    where: { id: formularioId },
    select: { id: true, titulo: true, descricao: true, campos: true, ativo: true, mensagemFinal: true, nucleoId: true },
  });
}

export async function getFormulariosDeInscricao(nucleoId: string) {
  return prisma.formularioCustom.findMany({
    where: { nucleoId, inscricao: { not: null } },
    select: { id: true, titulo: true, _count: { select: { respostas: true } } },
    orderBy: { createdAt: "desc" },
  });
}
