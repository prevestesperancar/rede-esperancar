import { redirect } from "next/navigation";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { auth } from "@/lib/auth";
import { exigirAreaNaPagina } from "@/lib/acesso-pedagogico";
import { getFrequenciaDetalhadaDoNucleo, getFrequenciaResumoDoNucleo, getNucleoNome } from "@/lib/queries/gestao";
import { FrequenciaDashboard } from "@/components/gestao/FrequenciaDashboard";
import { diaValido, noBrasil, nomeDoPeriodo } from "@/lib/presenca";
import { FiltroTurmaFrequencia } from "@/components/gestao/FiltroTurmaFrequencia";
import { FiltroNivelFrequencia } from "@/components/gestao/FiltroNivelFrequencia";

const PERMITIDOS = ["COORDENACAO", "APOIO_PSICOSSOCIAL", "APOIO_PEDAGOGICO", "ADMIN"];

function corPercentual(p: number | null) {
  if (p === null) return "text-ink-faint";
  if (p >= 75) return "text-teal";
  if (p >= 50) return "text-yellow-ink";
  return "text-terracotta";
}

function correspondeAoNivel(percentual: number | null, nivel?: string) {
  if (!nivel) return true;
  if (percentual === null) return false;
  if (nivel === "baixa") return percentual < 50;
  if (nivel === "media") return percentual >= 50 && percentual < 75;
  if (nivel === "ok") return percentual >= 75;
  return true;
}

export default async function FrequenciaDetalhadaPage({
  searchParams,
}: {
  searchParams: Promise<{ turma?: string; nivel?: string; busca?: string; data?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");
  await exigirAreaNaPagina(session.user, "frequencia");
  if (!PERMITIDOS.includes(session.user.role)) redirect("/gestao");

  const { turma: turmaFiltro, nivel: nivelFiltro, busca, data } = await searchParams;
  const dia = data && diaValido(data) ? data : noBrasil().dia;
  const registro = session.user.role === "APOIO_PEDAGOGICO" ? await getFrequenciaResumoDoNucleo(session.user.nucleoId, dia) : null;
  const termo = busca?.trim().toLowerCase() ?? "";

  const [todosEstudantes, nucleoNome] = await Promise.all([
    getFrequenciaDetalhadaDoNucleo(session.user.nucleoId),
    getNucleoNome(session.user.nucleoId),
  ]);

  const turmasDisponiveis = [...new Set(todosEstudantes.map((e) => e.turmaNome))].sort();
  const estudantes = todosEstudantes
    .filter((e) => !turmaFiltro || e.turmaNome === turmaFiltro)
    .filter((e) => correspondeAoNivel(e.percentual, nivelFiltro))
    .filter((e) => !termo || e.nome.toLowerCase().includes(termo));

  const baixaFrequencia = estudantes.filter((e) => e.percentual !== null && e.percentual < 50);

  return (
    <div>
      <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
        <div>
          <CabecalhoNucleo nome={nucleoNome} />
          <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight">Frequência detalhada</h1>
        </div>
        <form className="flex flex-wrap items-center gap-2.5">
          {turmaFiltro && <input type="hidden" name="turma" value={turmaFiltro} />}
          {nivelFiltro && <input type="hidden" name="nivel" value={nivelFiltro} />}
          <input
            name="busca"
            defaultValue={busca ?? ""}
            placeholder="Buscar estudante"
            className="text-sm font-semibold px-4 py-2.5 rounded-full border border-border-strong bg-surface min-w-[220px]"
          />
        </form>
        <FiltroTurmaFrequencia turmas={turmasDisponiveis} turmaAtual={turmaFiltro} />
        <FiltroNivelFrequencia nivelAtual={nivelFiltro} />
        <a
          href="/api/exportar-frequencia"
          className="font-bold text-sm px-4 py-2.5 rounded-full border border-border-strong text-ink-soft hover:text-ink"
        >
           Exportar Excel
        </a>
      </div>

      {registro && <FrequenciaDashboard turmas={registro} data={dia} />}

      {baixaFrequencia.length > 0 && (
        <div className="bg-terracotta/5 border border-terracotta/30 rounded-[18px] p-5 mb-6">
          <h3 className="font-extrabold text-[15px] text-terracotta mb-1">
             Estudantes com frequência abaixo de 50%
          </h3>
          <p className="text-xs text-ink-soft mb-3">
            Requerem atenção — considere registrar contato pelo acompanhamento do estudante.
          </p>
          <div className="flex flex-col gap-2">
            {baixaFrequencia.map((e) => (
              <div
                key={e.estudanteId}
                className="flex items-center justify-between bg-surface rounded-xl px-3.5 py-2.5"
              >
                <div>
                  <div className="font-bold text-sm">{e.nome}</div>
                  <div className="text-xs text-ink-faint">{e.turmaNome}</div>
                </div>
                <span className="font-mono text-sm font-bold text-terracotta">{e.percentual}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {estudantes.map((e) => (
          <div key={e.estudanteId} className="bg-surface border border-border rounded-[18px] p-5">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <div>
                <div className="font-bold text-sm">{e.nome}</div>
                <div className="text-xs text-ink-faint">{e.turmaNome}</div>
              </div>
              <div className="flex gap-4">
                <div className="text-right">
                  <div className="font-mono text-[10px] font-bold uppercase text-ink-faint">Geral</div>
                  <span className={`font-mono text-sm font-bold ${corPercentual(e.percentual)}`}>
                    {e.percentual !== null ? `${e.percentual}%` : "—"}
                  </span>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[10px] font-bold uppercase text-ink-faint">Este mês</div>
                  <span className={`font-mono text-sm font-bold ${corPercentual(e.percentualMes)}`}>
                    {e.percentualMes !== null ? `${e.percentualMes}%` : "—"}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {e.registros.map((r, i) => (
                <span
                  key={i}
                  title={`${r.data.toLocaleDateString("pt-BR")}, ${nomeDoPeriodo(r.periodo)}`}
                  className={`text-[10px] font-mono font-bold px-2 py-1 rounded-full ${
                    r.presente ? "bg-teal/10 text-teal" : "bg-terracotta/10 text-terracotta"
                  }`}
                >
                  {r.data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}{r.periodo && ` ${nomeDoPeriodo(r.periodo)}`}
                </span>
              ))}
              {e.registros.length === 0 && (
                <span className="text-xs text-ink-faint">Nenhum registro de frequência.</span>
              )}
            </div>
          </div>
        ))}
        {estudantes.length === 0 && (
          <p className="text-sm text-ink-faint">Nenhum estudante matriculado ainda.</p>
        )}
      </div>
    </div>
  );
}
