import Link from "next/link";
import { redirect } from "next/navigation";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { ArquivarEstudantesTurmaButton } from "@/components/gestao/ArquivarEstudantesTurmaButton";
import { AbrirNovoForm } from "@/components/gestao/AbrirNovoForm";
import { auth } from "@/lib/auth";
import { exigirAreaNaPagina } from "@/lib/acesso-pedagogico";
import {
  getTurmasDoNucleo,
  getProfessoresDoNucleo,
  getFrequenciaGeralTurma,
  getNucleoNome,
} from "@/lib/queries/gestao";
import { apagarDisciplinaGrade, apagarTurma } from "@/actions/gestao";
import { NovaDisciplinaGradeForm } from "@/components/gestao/NovaDisciplinaGradeForm";
import { NovaTurmaForm } from "@/components/gestao/NovaTurmaForm";
import { DuplicarTurmaForm } from "@/components/gestao/DuplicarTurmaForm";
import { EditarTurmaForm } from "@/components/gestao/EditarTurmaForm";
import { ToggleTurmaAtivaButton } from "@/components/gestao/ToggleTurmaAtivaButton";
import { ApagarItemButton } from "@/components/gestao/ApagarItemButton";
import { GradeSemanal } from "@/components/gestao/GradeSemanal";
import { lerHorarios } from "@/lib/horario-turma";
import { GradeToolbar } from "@/components/gestao/GradeToolbar";

export default async function TurmasPage({
  searchParams,
}: {
  searchParams: Promise<{ turma?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");
  await exigirAreaNaPagina(session.user, "turmas");

  const pedagogico = session.user.role === "APOIO_PEDAGOGICO";

  const [turmas, professores, nucleoNome] = await Promise.all([
    getTurmasDoNucleo(session.user.nucleoId),
    getProfessoresDoNucleo(session.user.nucleoId),
    getNucleoNome(session.user.nucleoId),
  ]);

  const { turma: turmaParam } = await searchParams;
  const todasSelecionadas = turmaParam === "todas";
  const turmaSelecionada = todasSelecionadas ? undefined : turmas.find((t) => t.id === turmaParam) ?? turmas[0];
  const turmasVisiveis = turmaSelecionada ? [turmaSelecionada] : turmas;

  const frequencias = await Promise.all(
    turmas.map((t) => getFrequenciaGeralTurma(t.id))
  );
  const frequenciaPorTurma = Object.fromEntries(turmas.map((t, i) => [t.id, frequencias[i]]));

  return (
    <div>
      <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
        <div>
          <CabecalhoNucleo nome={nucleoNome} />
          <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight">Turmas</h1>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 flex-wrap mb-4">
        <GradeToolbar
          selecionadaId={turmaSelecionada?.id ?? "todas"}
          opcoes={[
            { id: "todas", rotulo: "Todas as turmas", titulo: "", aulas: [] },
            ...turmas.map((t) => ({
              id: t.id,
              rotulo: `${t.nome} — ${t.periodo}`,
              titulo: `${t.nome} — ${t.periodo}`,
              aulas: t.disciplinas.map((d) => ({
                id: d.id,
                diaSemana: d.diaSemana,
                horaInicio: d.horaInicio,
                horaFim: d.horaFim,
                disciplina: d.disciplina.nome,
                professor: d.professor.nome,
              })),
            })),
          ]}
        />
        {!pedagogico && <AbrirNovoForm inline rotulo="Nova turma"><NovaTurmaForm /></AbrirNovoForm>}
      </div>

      <section className="bg-surface border border-border rounded-[18px] p-5 mb-6">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <h2 className="font-display text-xl">{turmaSelecionada ? "Turma e grade semanal" : "Turmas"}</h2>

        </div>
        {turmaSelecionada && (
          <GradeSemanal
            key={turmaSelecionada.id}
            editavel={["COORDENACAO", "ADMIN"].includes(session.user.role) || pedagogico}
            aulas={turmaSelecionada.disciplinas.map((d) => ({
              id: d.id,
              diaSemana: d.diaSemana,
              horaInicio: d.horaInicio,
              horaFim: d.horaFim,
              disciplina: d.disciplina.nome,
              professor: d.professor.nome,
            }))}
          />
        )}
      </section>

      {turmasVisiveis.map((turma) => {
        const pct = Math.min(
          100,
          Math.round((turma.matriculas.length / turma.capacidade) * 100)
        );
        const freq = frequenciaPorTurma[turma.id];

        return (
          <div
            key={turma.id}
            className="bg-surface border border-border rounded-[18px] p-5 mb-4"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-extrabold text-base">
                {turma.nome} — {turma.periodo}
              </h3>
              <div className="flex items-center gap-2">
                {!pedagogico && <ToggleTurmaAtivaButton turmaId={turma.id} ativo={turma.ativo} />}
                {!pedagogico && <ArquivarEstudantesTurmaButton turmaId={turma.id} total={turma.matriculas.length} />}
                <span className="text-[11px] font-bold uppercase text-teal bg-teal/10 px-2.5 py-1 rounded-full">
                  {turma.matriculas.length}/{turma.capacidade} vagas
                </span>
                {!pedagogico && <ApagarItemButton
                  id={turma.id}
                  action={apagarTurma}
                  confirmMessage={`Excluir a turma "${turma.nome} — ${turma.periodo}"? Isso remove todas as matrículas e a grade de horários dela permanentemente.`}
                  label="Excluir turma"
                />}
              </div>
            </div>
            <div className="h-1.5 bg-border rounded-full overflow-hidden mb-4">
              <div
                className="h-full bg-teal rounded-full"
                style={{ width: `${pct}%` }}
              />
            </div>



            <div className="grid sm:grid-cols-2 gap-4 mb-4 mt-4">
              <div className="bg-paper rounded-2xl p-3.5">
                <div className="font-mono text-[11px] font-bold uppercase text-ink-faint mb-1">
                  Frequência geral da turma
                </div>
                <div className="font-display text-xl">
                  {freq.percentual !== null ? `${freq.percentual}%` : "—"}
                </div>
                <div className="text-xs text-ink-faint">
                  {freq.total > 0
                    ? `${freq.presentes}/${freq.total} presenças registradas`
                    : "Nenhum registro de frequência ainda."}
                </div>
              </div>
              <div className="bg-paper rounded-2xl p-3.5">
                <div className="font-mono text-[11px] font-bold uppercase text-ink-faint mb-1">
                  Matriculados
                </div>
                <div className="font-display text-xl">{turma.matriculas.length}</div>
                <div className="text-xs text-ink-faint">de {turma.capacidade} vagas</div>
              </div>
            </div>



            <details className="mt-4 group">
              <summary className="cursor-pointer list-none inline-flex items-center gap-2 text-sm font-bold px-4 py-2 rounded-full border border-border-strong text-ink-soft hover:text-ink">
                Editar turma
              </summary>
              <div className="mt-4 flex flex-col gap-5">
                            <EditarTurmaForm
                turmaId={turma.id}
                nome={turma.nome}
                periodo={turma.periodo}
                horarios={lerHorarios(turma.horarios)}
                capacidade={turma.capacidade}
                whatsappLink={turma.whatsappLink}
              />
                <div>
                  <div className="text-sm font-bold mb-2">Aulas cadastradas</div>
                  <div className="flex flex-col">
                    {turma.disciplinas.map((d) => (
                      <div
                        key={d.id}
                        className="grid grid-cols-[100px_110px_minmax(0,1.2fr)_minmax(0,1fr)_auto] items-center gap-2.5 py-2.5 border-b border-border last:border-b-0 text-sm"
                      >
                        <span className="font-mono text-xs text-ink-faint">
                          {d.diaSemana}
                        </span>
                        <span className="font-mono text-xs text-ink-faint">
                          {d.horaInicio} às {d.horaFim}
                        </span>
                        <span className="font-bold min-w-0 [overflow-wrap:anywhere]">
                          {d.disciplina.nome}
                        </span>
                        <span className="text-ink-soft text-xs min-w-0 [overflow-wrap:anywhere]">
                          {d.professor.nome}
                        </span>
                        <ApagarItemButton
                          id={d.id}
                          action={apagarDisciplinaGrade}
                          confirmMessage="Remover esta aula da grade?"
                        />
                      </div>
                    ))}
                    {turma.disciplinas.length === 0 && (
                      <p className="text-sm text-ink-faint">Grade ainda vazia.</p>
                    )}
                  </div>
                  <NovaDisciplinaGradeForm
                    turmaId={turma.id}
                    professores={professores.map((p) => ({ id: p.id, nome: p.nome }))}
                  />
                </div>
              </div>
            </details>
            {!pedagogico && (
              <details className="mt-3">
                <summary className="cursor-pointer list-none inline-flex items-center gap-2 text-sm font-bold px-4 py-2 rounded-full border border-border-strong text-ink-soft hover:text-ink">
                  Duplicar turma
                </summary>
                <DuplicarTurmaForm
                  origem={{ id: turma.id, nome: turma.nome, periodo: turma.periodo, capacidade: turma.capacidade, ativo: turma.ativo }}
                  horariosOrigem={lerHorarios(turma.horarios)}
                  aulasOrigem={turma.disciplinas.map((d) => ({
                    id: d.id,
                    disciplinaId: d.disciplinaId,
                    disciplina: d.disciplina.nome,
                    professorId: d.professorId,
                    professor: d.professor.nome,
                    diaSemana: d.diaSemana,
                    horaInicio: d.horaInicio,
                    horaFim: d.horaFim,
                  }))}
                  professores={professores.map((p) => ({ id: p.id, nome: p.nome }))}
                />
              </details>
            )}
            <div className="mt-5 flex items-center justify-between gap-3 flex-wrap">
              <span className="text-sm font-bold">
                {turma.matriculas.length} matriculado(s)
              </span>
              <Link
                href={`/gestao/estudantes?turma=${turma.id}`}
                className="text-sm font-bold px-4 py-2 rounded-full bg-yellow text-yellow-ink"
              >
                Ver alunos desta turma
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
