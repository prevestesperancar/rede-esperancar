import { unstable_cache } from "next/cache";
import { cache } from "react";
import type { ExameVestibular, RespostaVestibular } from "@/generated/prisma/client";
import { noBrasil } from "@/lib/presenca";
import { prisma } from "@/lib/prisma";
import { enviarPush } from "@/lib/push";
import { direitoACota, lembretesDoDia, lerDatas, lerNotas, pendencias, tipoValido, type Exame, type Resposta } from "@/lib/vestibular";

export const paraExame = (e: Pick<ExameVestibular, "id" | "tipo" | "ano" | "ativo" | "datas">): Exame[] =>
  tipoValido(e.tipo) ? [{ id: e.id, tipo: e.tipo, ano: e.ano, ativo: e.ativo, datas: lerDatas(e.datas) }] : [];
export const paraResposta = (r: RespostaVestibular): Resposta => ({
  exameId: r.exameId, inscrito: r.inscrito, isencao: r.isencao, cota: r.cota, fez: r.fez, conceito: r.conceito, notas: lerNotas(r.notas), relembrarEm: r.relembrarEm,
});

export const lerExames = cache(async () => (await prisma.exameVestibular.findMany({ orderBy: [{ ano: "desc" }, { tipo: "asc" }] })).flatMap(paraExame));

// null = não se aplica: ex-aluno ou inscrição ainda não aprovada.
export const vestibularDoEstudante = cache(async (userId: string) => {
  const [exames, estudante] = await Promise.all([
    lerExames(),
    prisma.estudante.findFirst({
      where: { userId, arquivado: false, matriculas: { some: { status: "APROVADA" } } },
      select: { id: true, rendaFamiliar: true, racaCor: true, escolaPublica: true, respostasVestibular: true },
    }),
  ]);
  if (!estudante) return null;
  const respostas = estudante.respostasVestibular.map(paraResposta), hoje = noBrasil().dia;
  return { estudanteId: estudante.id, exames, respostas, hoje, direito: direitoACota(estudante), pendentes: pendencias(exames, respostas, hoje) };
});

export async function painelDoNucleo(nucleoId: string) {
  const [todos, estudantes] = await Promise.all([
    lerExames(),
    prisma.estudante.findMany({
      where: { arquivado: false, status: { notIn: ["DESISTENTE", "TRANSFERIDO"] }, matriculas: { some: { status: "APROVADA", turma: { nucleoId } } } },
      select: {
        id: true, rendaFamiliar: true, racaCor: true, escolaPublica: true, user: { select: { nome: true } }, respostasVestibular: true,
        matriculas: { where: { status: "APROVADA", turma: { nucleoId } }, select: { turma: { select: { nome: true } } } },
      },
      orderBy: { user: { nome: "asc" } },
    }),
  ]);
  const pessoas = estudantes.map((e) => ({
    id: e.id, nome: e.user.nome, turmas: [...new Set(e.matriculas.map((m) => m.turma.nome))].join(", "),
    direito: direitoACota(e), respostas: new Map(e.respostasVestibular.map((r) => [r.exameId, paraResposta(r)])),
  }));
  const exames = todos.filter((e) => e.ativo || pessoas.some((p) => p.respostas.has(e.id)));
  return { exames, todos, pessoas, hoje: noBrasil().dia };
}
export type Pessoa = Awaited<ReturnType<typeof painelDoNucleo>>["pessoas"][number];

const examesLigados = unstable_cache(async () => prisma.exameVestibular.findMany({ where: { ativo: true } }), ["exames-ligados"], { revalidate: 600 });

// Lembretes dos prazos, entre 9h e 21h, uma vez cada.
export async function avisarVestibulares(agora = noBrasil()) {
  if (agora.minutos < 9 * 60 || agora.minutos >= 21 * 60) return;
  for (const e of (await examesLigados()).flatMap(paraExame)) {
    for (const l of lembretesDoDia(e, agora.dia)) {
      const { count } = await prisma.avisoVestibular.createMany({ data: { exameId: e.id, marco: `${l.marco}:${agora.dia.slice(0, 4)}` }, skipDuplicates: true });
      if (count === 0) continue;
      const fora = l.quem === "TODOS" ? null
        : l.quem === "SEM_INSCRICAO" ? { inscrito: { not: null } }
        : { OR: [{ inscrito: false }, { cota: { not: null, notIn: ["NAO"] } }] };
      const alunos = await prisma.estudante.findMany({
        where: {
          arquivado: false, status: { notIn: ["DESISTENTE", "TRANSFERIDO"] }, matriculas: { some: { status: "APROVADA" } },
          ...(fora ? { respostasVestibular: { none: { exameId: e.id, ...fora } } } : {}),
        },
        select: { userId: true },
      });
      const pessoas = alunos.map((a) => a.userId);
      if (!pessoas.length) continue;
      await prisma.notificacao.createMany({ data: pessoas.map((userId) => ({ userId, tipo: "VESTIBULAR", mensagem: `${l.titulo}. ${l.texto}`, link: "/aluno/vestibular" })) });
      await enviarPush(pessoas, { titulo: l.titulo, texto: l.texto, link: "/aluno/vestibular" }, 12 * 3600);
    }
  }
}
