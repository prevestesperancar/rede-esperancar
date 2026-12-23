import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { PainelPresenca } from "@/components/presenca/PainelPresenca";
import { driveLigado } from "@/lib/drive-armazem";
import { getNucleoNome } from "@/lib/queries/gestao";
import { dataDaFrequencia, diaValido, estadoDaJanela, noBrasil, nomeDoPeriodo, periodosDoDia, semanaDe } from "@/lib/presenca";
import { textoAtual } from "@/lib/presenca-servidor";

export default async function PresencaGestaoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = (await auth())?.user;
  if (!u?.nucleoId) redirect("/login");
  if (!["COORDENACAO", "APOIO_PSICOSSOCIAL"].includes(u.role)) redirect("/gestao");
  const q = await searchParams;
  const agora = noBrasil();
  const dia = typeof q.dia === "string" && diaValido(q.dia) && q.dia <= "2100" ? q.dia : agora.dia;

  const [turmas, texto, drive, nucleoNome] = await Promise.all([
    prisma.turma.findMany({
      where: { nucleoId: u.nucleoId, arquivada: false }, orderBy: { nome: "asc" },
      select: { id: true, nome: true, horarios: true, presencaFoto: true, disciplinas: { select: { diaSemana: true, horaInicio: true, horaFim: true } }, diasSemAula: { where: { dia } } },
    }),
    textoAtual(), driveLigado(), getNucleoNome(u.nucleoId),
  ]);
  const turma = turmas.find((t) => t.id === q.turma) ?? turmas.find((t) => t.presencaFoto) ?? turmas[0];
  const matriculas = turma
    ? await prisma.matricula.findMany({
        where: { turmaId: turma.id, status: "APROVADA", estudante: { arquivado: false, status: { notIn: ["DESISTENTE", "TRANSFERIDO"] } } },
        select: {
          estudante: {
            select: {
              id: true, user: { select: { nome: true } },
              frequencias: { where: { turmaId: turma.id, data: dataDaFrequencia(dia) }, select: { presente: true, periodo: true } },
              presencasFoto: { where: { turmaId: turma.id, dia }, select: { createdAt: true, periodo: true, sala: { select: { id: true, excluidoEm: true } }, selfie: { select: { id: true, excluidoEm: true } } } },
              autorizacoesFoto: { where: { textoId: texto?.id ?? "", revogadaEm: null }, select: { id: true } },
            },
          },
        },
      })
    : [];

  const daGrade = turma ? periodosDoDia(semanaDe(dia), turma.disciplinas, turma.horarios) : [];
  // Registros guardados em um período que saiu da grade continuam visíveis.
  const guardados = new Set(matriculas.flatMap(({ estudante: e }) => [...e.presencasFoto, ...e.frequencias].map((r) => r.periodo)));
  const periodos: { id: string; nome: string }[] = [...daGrade, ...["", "MANHA", "TARDE", "NOITE"].filter((id) => guardados.has(id) && !daGrade.some((p) => p.id === id)).map((id) => ({ id, nome: nomeDoPeriodo(id) }))];
  const comEstado = daGrade.map((p) => ({ ...p, estado: dia < agora.dia ? ("encerrada" as const) : dia > agora.dia ? ("antes" as const) : estadoDaJanela(p, agora.minutos) }));
  const periodo = periodos.find((p) => p.id === q.periodo)?.id ?? (comEstado.find((p) => p.estado === "aberta") ?? comEstado.findLast((p) => p.estado === "encerrada") ?? periodos[0])?.id ?? "";
  const janela = comEstado.find((p) => p.id === periodo);
  const viva = (f?: { id: string; excluidoEm: Date | null } | null) => (f && !f.excluidoEm ? f.id : null);
  return (
    <div>
      <CabecalhoNucleo nome={nucleoNome} />
      <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight mb-5">Presença com foto</h1>
      <PainelPresenca
        coordenacao={u.role === "COORDENACAO"}
        pronta={!!texto && drive}
        falta={!texto ? "Falta o texto de autorização aprovado pela rede. Assim que o admin geral publicar, você poderá ligar a presença com foto." : !drive ? "O Drive está fora do ar. Tente de novo em instantes." : null}
        turmas={turmas.map((t) => ({ id: t.id, nome: t.nome, ligada: t.presencaFoto }))}
        turmaId={turma?.id ?? null}
        dia={dia}
        hoje={agora.dia}
        semAula={!!turma?.diasSemAula.length}
        periodos={periodos}
        periodo={periodo}
        inicio={janela?.inicio ?? null}
        fim={janela?.fim ?? null}
        estado={janela?.estado ?? "sem-aula"}
        estudantes={matriculas
          .map(({ estudante: e }) => {
            const p = e.presencasFoto.find((x) => x.periodo === periodo);
            return {
              id: e.id, nome: e.user.nome, autorizou: e.autorizacoesFoto.length > 0, presente: e.frequencias.find((x) => x.periodo === periodo)?.presente ?? null,
              hora: p ? p.createdAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) : null,
              sala: viva(p?.sala), selfie: viva(p?.selfie),
            };
          })
          .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))}
      />
    </div>
  );
}
