import { redirect } from "next/navigation";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { AbrirNovoForm } from "@/components/gestao/AbrirNovoForm";
import { auth } from "@/lib/auth";
import { exigirAreaNaPagina } from "@/lib/acesso-pedagogico";
import {
  getMonitoriasDoNucleo,
  getMonitoriasDoProfessor,
  getTurmasDoNucleo,
  getNucleoNome,
  getDisciplinasDoNucleo,
  getDisciplinasDoProfessor,
} from "@/lib/queries/gestao";
import { apagarMonitoria } from "@/actions/gestao";
import { NovaMonitoriaForm } from "@/components/gestao/NovaMonitoriaForm";
import { EditarMonitoriaForm } from "@/components/gestao/EditarMonitoriaForm";
import { ApagarItemButton } from "@/components/gestao/ApagarItemButton";

export default async function GestaoMonitoriasPage() {
  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");
  await exigirAreaNaPagina(session.user, "monitorias");

  const isProfessor = session.user.role === "PROFESSOR";

  const [monitorias, turmas, nucleoNome, disciplinas] = await Promise.all([
    isProfessor
      ? getMonitoriasDoProfessor(session.user.id)
      : getMonitoriasDoNucleo(session.user.nucleoId),
    getTurmasDoNucleo(session.user.nucleoId),
    getNucleoNome(session.user.nucleoId),
    isProfessor
      ? getDisciplinasDoProfessor(session.user.id)
      : getDisciplinasDoNucleo(session.user.nucleoId),
  ]);

  return (
    <div>
      <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
        <div>
          <CabecalhoNucleo nome={nucleoNome} />
          <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight">Minha grade de monitorias</h1>
        </div>
      </div>

      <AbrirNovoForm rotulo="Nova monitoria"><NovaMonitoriaForm
        turmas={turmas.map((t) => ({ id: t.id, nome: t.nome }))}
        disciplinas={disciplinas.map((d) => ({ id: d.id, nome: d.nome }))}
        isProfessor={isProfessor}
      /></AbrirNovoForm>

      <div className="flex gap-4 overflow-x-auto pb-2 items-start">
        {Object.entries(
          monitorias.reduce<Record<string, typeof monitorias>>((acc, m) => {
            (acc[m.diaSemana] ??= []).push(m);
            return acc;
          }, {})
        ).map(([dia, itens]) => (
          <div key={dia} className="min-w-[250px] w-[250px] flex-shrink-0 bg-paper border border-border rounded-[18px] p-3">
            <div className="flex items-center justify-between px-1.5 pb-2.5">
              <span className="font-display text-base">{dia}</span>
              <span className="font-mono text-[11px] font-bold text-ink-soft">{itens.length}</span>
            </div>
            <div className="flex flex-col gap-2.5">
              {itens.map((m) => (
                <div key={m.id} className="bg-surface border border-border rounded-[14px] p-3.5 shadow-[0_1px_0_rgba(15,27,33,0.06)]">
                  <div className="font-mono text-[11px] font-bold text-terracotta">
                    {m.horaInicio}–{m.horaFim}
                  </div>
                  <div className="font-bold text-sm mt-1">{m.disciplina?.nome ?? "Monitoria"}</div>
                  <div className="text-xs text-ink-soft mt-0.5">
                    {m.turma ? m.turma.nome : m.global ? "Todos os prés" : "Todo o núcleo"}
                  </div>
                  {m.materiais && <div className="text-xs text-ink-soft mt-1.5">{m.materiais}</div>}
                  {m.link && (
                    <a href={m.link} className="text-xs font-bold text-terracotta inline-block mt-1.5">
                      Link da aula
                    </a>
                  )}
                  {(!isProfessor || m.professorId === session.user.id) && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2.5">
                      <EditarMonitoriaForm
                        monitoriaId={m.id}
                        diaSemana={m.diaSemana}
                        horaInicio={m.horaInicio}
                        horaFim={m.horaFim}
                        materiais={m.materiais}
                        link={m.link}
                        disciplinaId={m.disciplinaId}
                        disciplinas={disciplinas.map((d) => ({ id: d.id, nome: d.nome }))}
                      />
                      {(session.user.role !== "APOIO_PEDAGOGICO" || m.criadoPorId === session.user.id) && <ApagarItemButton id={m.id} action={apagarMonitoria} confirmMessage="Apagar esta monitoria?" />}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        {monitorias.length === 0 && (
          <p className="text-sm text-ink-faint p-5">Nenhuma monitoria ainda.</p>
        )}
      </div>
    </div>
  );
}
