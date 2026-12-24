import { redirect } from "next/navigation";
import { AssinaturaCoordenacao } from "@/components/certificados/Assinatura";
import { Emitidos, type LoteEmitido } from "@/components/certificados/Emitidos";
import { NovoCertificado, type Cadastrado } from "@/components/certificados/NovoCertificado";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { auth } from "@/lib/auth";
import { CATEGORIAS, type Categoria } from "@/lib/certificados";
import { PODE_CERTIFICAR } from "@/lib/certificados-servidor";
import { noBrasil } from "@/lib/presenca";
import { prisma } from "@/lib/prisma";

const FUNCAO: Record<string, string> = { MONITOR: "monitor(a)", APOIO_PEDAGOGICO: "apoio pedagógico", APOIO_PSICOSSOCIAL: "apoio psicossocial", COORDENACAO: "coordenador(a)" };

export default async function CertificadosPage() {
  const u = (await auth())?.user;
  if (!u?.nucleoId) redirect("/login");
  if (!PODE_CERTIFICAR.includes(u.role)) redirect("/gestao");
  const nucleoId = u.nucleoId;

  const [nucleo, assinatura, turmas, matriculas, equipe, certificados] = await Promise.all([
    prisma.nucleo.findUniqueOrThrow({ where: { id: nucleoId }, select: { nome: true, cidade: true, googleSheetsUrl: true, coordenador: { select: { nome: true } } } }),
    prisma.assinaturaCertificado.findFirst({ where: { nucleoId, ativa: true }, orderBy: { createdAt: "desc" }, select: { id: true, nome: true, cargo: true } }),
    prisma.turma.findMany({ where: { nucleoId }, orderBy: [{ arquivada: "asc" }, { nome: "asc" }], select: { id: true, nome: true, arquivada: true } }),
    prisma.matricula.findMany({ where: { status: "APROVADA", turma: { nucleoId } }, select: { turmaId: true, estudante: { select: { arquivado: true, user: { select: { id: true, nome: true } } } } } }),
    prisma.user.findMany({
      where: { nucleoId, role: { in: ["PROFESSOR", "MONITOR", "APOIO_PEDAGOGICO", "APOIO_PSICOSSOCIAL", "COORDENACAO"] } },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, role: true, materia: true, disciplinasQueLeciona: { select: { disciplina: { select: { nome: true } } } } },
    }),
    prisma.certificado.findMany({ where: { nucleoId }, orderBy: [{ createdAt: "desc" }, { nome: "asc" }], select: { id: true, lote: true, nome: true, categoria: true, createdAt: true, assinaturaId: true } }),
  ]);

  const alunos = new Map<string, Cadastrado>();
  for (const m of matriculas) {
    const a = alunos.get(m.estudante.user.id) ?? { id: m.estudante.user.id, nome: m.estudante.user.nome, detalhe: "", turmas: [], ex: m.estudante.arquivado };
    a.turmas.push(m.turmaId);
    alunos.set(a.id, a);
  }
  const cadastrados: Record<Categoria, Cadastrado[]> = {
    ALUNO: [...alunos.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    PROFESSOR: equipe
      .filter((p) => p.role === "PROFESSOR")
      .map((p) => ({ id: p.id, nome: p.nome, detalhe: p.materia || [...new Set(p.disciplinasQueLeciona.map((d) => d.disciplina.nome))].join(", "), turmas: [] })),
    VOLUNTARIO: equipe.filter((p) => p.role !== "PROFESSOR").map((p) => ({ id: p.id, nome: p.nome, detalhe: FUNCAO[p.role] ?? "", turmas: [] })),
  };

  const lotes = new Map<string, LoteEmitido>();
  for (const c of certificados) {
    const l = lotes.get(c.lote) ?? {
      lote: c.lote,
      categoria: CATEGORIAS[c.categoria as Categoria]?.rotulo ?? c.categoria,
      quando: c.createdAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
      assinado: !!c.assinaturaId,
      pessoas: [],
    };
    l.pessoas.push({ id: c.id, nome: c.nome });
    lotes.set(c.lote, l);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <CabecalhoNucleo nome={nucleo.nome} />
        <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight">Certificados</h1>
      </div>
      <AssinaturaCoordenacao key={assinatura?.id ?? "nova"} atual={assinatura} sugestao={nucleo.coordenador?.nome ?? ""} />
      <NovoCertificado nucleo={nucleo.nome} cidade={nucleo.cidade} hoje={noBrasil().dia} assinado={!!assinatura} temPlanilha={!!nucleo.googleSheetsUrl} turmas={turmas} cadastrados={cadastrados} />
      <Emitidos lotes={[...lotes.values()]} />
    </div>
  );
}
