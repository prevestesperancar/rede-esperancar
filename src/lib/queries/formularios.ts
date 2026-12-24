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
    select: { id: true, titulo: true, descricao: true, campos: true, ativo: true, mensagemFinal: true, capaUrl: true, nucleoId: true },
  });
}

export async function getFormulariosDeInscricao(nucleoId: string) {
  return prisma.formularioCustom.findMany({
    where: { nucleoId, inscricao: { not: null } },
    select: { id: true, titulo: true, inscricao: true, _count: { select: { respostas: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function getTurmasComVagas(nucleoId: string) {
  const turmas = await prisma.turma.findMany({
    where: { nucleoId, arquivada: false },
    select: { id: true, nome: true, periodo: true, capacidade: true, _count: { select: { matriculas: { where: { status: "APROVADA", estudante: { arquivado: false } } } } } },
    orderBy: { nome: "asc" },
  });
  return turmas.map(({ _count, ...t }) => ({ ...t, ocupadas: _count.matriculas }));
}

export async function getTurmasDasMatriculas(ids: string[]) {
  const lista = ids.length ? await prisma.matricula.findMany({ where: { id: { in: ids }, status: "APROVADA" }, select: { id: true, turma: { select: { id: true, nome: true, periodo: true } } } }) : [];
  return new Map(lista.map((m) => [m.id, m.turma]));
}
