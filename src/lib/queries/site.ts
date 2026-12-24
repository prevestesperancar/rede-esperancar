import { prisma } from "@/lib/prisma";
import { ordenarPorDiaSemana } from "@/lib/dias";
import { FORMULARIOS_ABERTOS } from "@/lib/inscricoes-abertas";
import { NUCLEO_CAMPOS_PUBLICOS } from "@/lib/nucleo-campos";

// Ex-alunos continuam com a matrícula guardada, mas não ocupam vaga.
const ATUAIS = { status: "APROVADA" as const, estudante: { arquivado: false } };

export async function getNucleos(busca?: string) {
  return prisma.nucleo.findMany({
    where: {
      ativo: true,
      ...(busca
        ? {
            OR: [
              { cidade: { contains: busca, mode: "insensitive" } },
              { bairro: { contains: busca, mode: "insensitive" } },
              { estado: { contains: busca, mode: "insensitive" } },
              { nome: { contains: busca, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    select: {
      ...NUCLEO_CAMPOS_PUBLICOS,
      turmas: { where: { ativo: true }, select: { id: true, capacidade: true, _count: { select: { matriculas: { where: ATUAIS } } } } },
      formularios: FORMULARIOS_ABERTOS,
    },
    orderBy: { nome: "asc" },
  });
}

export async function getNucleoBySlug(slug: string) {
  const nucleo = await prisma.nucleo.findUnique({
    where: { slug },
    include: {
      turmas: {
        where: { ativo: true },
        include: {
          matriculas: { where: ATUAIS },
          _count: { select: { matriculas: { where: ATUAIS } } },
          disciplinas: {
            include: { disciplina: true, professor: true },
            orderBy: { horaInicio: "asc" },
          },
        },
      },
      coordenador: true,
      formularios: FORMULARIOS_ABERTOS,
    },
  });
  if (!nucleo) return null;

  nucleo.turmas = nucleo.turmas.map((t) => ({ ...t, disciplinas: ordenarPorDiaSemana(t.disciplinas) }));
  return nucleo;
}

export async function getMateriaisPublicos(limit?: number) {
  return prisma.material.findMany({
    where: { publico: true },
    include: { disciplina: true },
    orderBy: { createdAt: "desc" },
    ...(limit ? { take: limit } : {}),
  });
}

export async function getEventosPublicos() {
  return prisma.evento.findMany({
    where: { publico: true, data: { gte: new Date() } },
    orderBy: { data: "asc" },
    take: 4,
  });
}

export async function getGaleriaEventosPublica(limit = 24) {
  return prisma.galeriaEvento.findMany({
    orderBy: { data: "desc" },
    take: limit,
    include: { nucleo: { select: { nome: true } } },
  });
}

export async function getNucleosComCoordenadas() {
  return prisma.nucleo.findMany({
    where: { ativo: true, latitude: { not: null }, longitude: { not: null } },
    select: { id: true, nome: true, slug: true, bairro: true, cidade: true, latitude: true, longitude: true },
  });
}

export async function getDepoimentosPublicos() {
  return prisma.depoimento.findMany({
    orderBy: { createdAt: "desc" },
    include: { nucleo: { select: { nome: true, slug: true, ativo: true } } },
  });
}

export async function getSiteStats() {
  const [nucleos, cidades, estudantesAprovados] = await Promise.all([
    prisma.nucleo.count({ where: { ativo: true } }),
    prisma.nucleo.findMany({
      where: { ativo: true },
      distinct: ["cidade"],
      select: { cidade: true },
    }),
    // Só núcleos ativos: deixa de fora o núcleo de teste.
    prisma.matricula.count({ where: { status: "APROVADA", turma: { nucleo: { ativo: true } } } }),
  ]);

  return {
    nucleos,
    cidades: cidades.length,
    estudantes: estudantesAprovados,
  };
}

export async function getFotosSite(secao: string) {
  return prisma.fotoSite.findMany({ where: { secao }, orderBy: { ordem: "asc" } });
}

// Histórias cadastradas pelo coordenador do núcleo (aparecem também na página geral).
export async function getHistoriasDoNucleo(nucleoId: string) {
  return prisma.depoimento.findMany({
    where: { nucleoId },
    orderBy: { createdAt: "desc" },
  });
}
