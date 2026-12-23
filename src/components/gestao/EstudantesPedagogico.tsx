import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { ExportarPresencaButton } from "@/components/gestao/ExportarPresencaButton";
import { FiltroTurmaEstudantes } from "@/components/gestao/FiltroTurmaEstudantes";
import { formatarCodigoEstudante } from "@/lib/codigo-estudante";
import { getResultadosSimuladosPorEstudante } from "@/actions/consulta";

const TITULO = "font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight";
const CARTAO = "bg-surface border border-border rounded-[18px] p-5";

function percentual(registros: { presente: boolean }[]) {
  if (registros.length === 0) return null;
  return Math.round((registros.filter((r) => r.presente).length / registros.length) * 100);
}

// O apoio pedagógico só recebe nome, turma, frequência e desempenho. As consultas
// escolhem campo a campo para que dado sensível nem saia do banco.
export async function ListaEstudantesPedagogico({
  nucleoId, nucleoNome, turmas, turmaId, busca,
}: {
  nucleoId: string;
  nucleoNome: string;
  turmas: { id: string; nome: string; periodo: string }[];
  turmaId?: string;
  busca?: string;
}) {
  const matriculas = await prisma.matricula.findMany({
    where: {
      status: "APROVADA",
      turma: { nucleoId, arquivada: false, ...(turmaId ? { id: turmaId } : {}) },
      estudante: { arquivado: false },
    },
    select: {
      id: true,
      turmaId: true,
      turma: { select: { nome: true, periodo: true } },
      estudante: {
        select: {
          codigo: true,
          user: { select: { nome: true } },
          frequencias: { select: { presente: true, turmaId: true } },
        },
      },
    },
    orderBy: { estudante: { user: { nome: "asc" } } },
  });
  const termo = (busca ?? "").trim().toLowerCase();
  const lista = matriculas.filter(
    (m) =>
      !termo ||
      m.estudante.user.nome.toLowerCase().includes(termo) ||
      formatarCodigoEstudante(m.estudante.codigo).toLowerCase().includes(termo)
  );

  return (
    <div>
      <div className="flex items-end justify-between mb-4 gap-4 flex-wrap">
        <div>
          <CabecalhoNucleo nome={nucleoNome} />
          <h1 className={TITULO}>Estudantes</h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <FiltroTurmaEstudantes turmas={turmas} turmaAtual={turmaId} />
          <ExportarPresencaButton turmaAtual={turmaId} />
        </div>
      </div>
      <div className={CARTAO}>
        <form className="flex flex-wrap gap-2.5 mb-5">
          {turmaId && <input type="hidden" name="turma" value={turmaId} />}
          <input
            type="search" name="busca" defaultValue={busca ?? ""} placeholder="Buscar por nome ou nº (EST-00001)"
            className="flex-1 min-w-[220px] rounded-full border border-border-strong px-4 py-2.5 text-sm outline-none focus:border-ink bg-surface"
          />
          <button type="submit" className="font-extrabold text-sm px-5 py-2.5 rounded-full bg-yellow text-yellow-ink">Buscar</button>
        </form>
        {lista.map((m) => {
          const pct = percentual(m.estudante.frequencias.filter((f) => f.turmaId === m.turmaId));
          return (
            <Link key={m.id} href={`/gestao/estudantes/${m.id}`} className="flex items-center gap-3 py-3 border-b border-border last:border-b-0 hover:bg-paper -mx-2 px-2 rounded-xl">
              <div className="flex-1 min-w-0">
                <div className="font-bold text-sm truncate">{m.estudante.user.nome}</div>
                <div className="text-xs text-ink-faint">
                  {formatarCodigoEstudante(m.estudante.codigo)} · {m.turma.nome} · {m.turma.periodo}
                </div>
              </div>
              <span className="text-xs font-bold text-ink-soft">
                {pct === null ? "Sem registro de frequência" : `${pct}% de frequência`}
              </span>
            </Link>
          );
        })}
        <p className="pt-3 text-xs text-ink-faint">{lista.length} estudante(s)</p>
      </div>
    </div>
  );
}

export async function FichaEstudantePedagogico({ matriculaId, nucleoId }: { matriculaId: string; nucleoId: string }) {
  const matricula = await prisma.matricula.findFirst({
    where: { id: matriculaId, status: "APROVADA", turma: { nucleoId } },
    select: {
      turmaId: true,
      turma: { select: { nome: true, periodo: true } },
      estudante: {
        select: {
          dataNascimento: true, // só para localizar os simulados; não é exibida
          user: { select: { nome: true } },
          frequencias: { select: { presente: true, turmaId: true } },
          redacoes: {
            select: { id: true, notaTotal: true, tema: { select: { titulo: true, prova: true } } },
            orderBy: { createdAt: "desc" },
          },
        },
      },
    },
  });
  if (!matricula) return <p className="text-sm text-ink-faint">Estudante não encontrado.</p>;

  const { estudante, turma } = matricula;
  const registros = estudante.frequencias.filter((f) => f.turmaId === matricula.turmaId);
  const pct = percentual(registros);
  const simulados = await getResultadosSimuladosPorEstudante(estudante.user.nome, estudante.dataNascimento);

  return (
    <div className="max-w-2xl">
      <Link href="/gestao/estudantes" className="text-sm font-bold text-ink-soft hover:text-ink">← Estudantes</Link>
      <h1 className={`${TITULO} mt-3`}>{estudante.user.nome}</h1>
      <p className="text-sm text-ink-soft mt-1 mb-6">{turma.nome} · {turma.periodo}</p>

      <div className={`${CARTAO} mb-4`}>
        <h2 className="font-extrabold text-sm mb-1">Frequência</h2>
        <div className="font-display text-2xl">{pct === null ? "—" : `${pct}%`}</div>
        <p className="text-xs text-ink-faint">
          {registros.length ? `${registros.filter((r) => r.presente).length} de ${registros.length} aulas registradas` : "Nenhum registro ainda."}
        </p>
      </div>
      <div className={`${CARTAO} mb-4`}>
        <h2 className="font-extrabold text-sm mb-2">Simulados</h2>
        {simulados.map((s, i) => (
          <div key={i} className="flex justify-between gap-3 py-2 border-b border-border last:border-b-0 text-sm">
            <span>{s.simulado} <span className="text-xs text-ink-faint">{s.data}</span></span>
            <b>{s.nota === null ? "sem nota" : `${s.nota}/${s.gabarito.split(",").length}`}</b>
          </div>
        ))}
        {simulados.length === 0 && <p className="text-sm text-ink-faint">Nenhum resultado encontrado.</p>}
      </div>
      <div className={CARTAO}>
        <h2 className="font-extrabold text-sm mb-2">Redações</h2>
        {estudante.redacoes.map((r) => (
          <div key={r.id} className="flex justify-between gap-3 py-2 border-b border-border last:border-b-0 text-sm">
            <span>{r.tema.prova} · {r.tema.titulo}</span>
            <b>{r.notaTotal ?? "Aguardando correção"}</b>
          </div>
        ))}
        {estudante.redacoes.length === 0 && <p className="text-sm text-ink-faint">Nenhuma redação enviada.</p>}
      </div>
    </div>
  );
}
