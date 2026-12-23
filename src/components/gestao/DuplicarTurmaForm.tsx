"use client";

import { useState, useTransition } from "react";
import { duplicarTurma } from "@/actions/gestao";
import { HorariosTurmaInput } from "@/components/gestao/HorariosTurmaInput";
import { DIAS_GRADE, diasDoTexto, erroNosHorarios, type HorarioDia } from "@/lib/horario-turma";

type Aula = {
  id: string;
  disciplinaId: string;
  disciplina: string;
  professorId: string;
  professor: string;
  diaSemana: string;
  horaInicio: string;
  horaFim: string;
};

const CAMPO = "rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm outline-none focus:border-ink";

export function DuplicarTurmaForm({
  origem,
  horariosOrigem,
  aulasOrigem,
  professores,
}: {
  origem: { id: string; nome: string; periodo: string; capacidade: number; ativo: boolean };
  horariosOrigem: HorarioDia[];
  aulasOrigem: Aula[];
  professores: { id: string; nome: string }[];
}) {
  const [nome, setNome] = useState(`${origem.nome} (cópia)`);
  const [capacidade, setCapacidade] = useState(String(origem.capacidade));
  const [whatsappLink, setWhatsappLink] = useState("");
  const [aberta, setAberta] = useState(origem.ativo);
  const [horarios, setHorarios] = useState<HorarioDia[]>(horariosOrigem.length ? horariosOrigem : diasDoTexto(origem.periodo));
  const [aulas, setAulas] = useState(aulasOrigem);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  const mudar = (id: string, campo: keyof Aula, valor: string) =>
    setAulas((lista) => lista.map((a) => (a.id === id ? { ...a, [campo]: valor } : a)));

  return (
    <form
      className="mt-4 bg-paper rounded-2xl p-4 flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const invalido = erroNosHorarios(horarios);
        setErro(invalido);
        if (invalido) return;
        iniciar(async () => {
          const resposta = await duplicarTurma({
            origemId: origem.id,
            nome,
            capacidade: Number(capacidade),
            whatsappLink,
            aberta,
            horarios,
            aulas: aulas.map(({ disciplinaId, professorId, diaSemana, horaInicio, horaFim }) => ({ disciplinaId, professorId, diaSemana, horaInicio, horaFim })),
          });
          if (resposta) setErro(resposta);
        });
      }}
    >
      <p className="text-sm text-ink-soft">
        A turma nova começa sem estudantes, sem frequência, sem avisos e sem materiais próprios. Ajuste o que precisar antes de salvar.
      </p>
      <div className="flex flex-wrap gap-3">
        <label className="text-sm font-bold flex flex-col gap-1.5 flex-1 min-w-[200px]">
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} required className={`${CAMPO} font-normal`} />
        </label>
        <label className="text-sm font-bold flex flex-col gap-1.5 w-[130px]">
          Capacidade
          <input type="number" min={1} value={capacidade} onChange={(e) => setCapacidade(e.target.value)} required className={`${CAMPO} font-normal`} />
        </label>
      </div>
      <HorariosTurmaInput horarios={horarios} onChange={setHorarios} />

      <div>
        <div className="text-sm font-bold mb-2">Aulas da grade</div>
        {aulas.length === 0 && <p className="text-sm text-ink-soft">Nenhuma aula será copiada.</p>}
        <div className="flex flex-col gap-2.5">
          {aulas.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-2 pb-2.5 border-b border-border last:border-b-0">
              <span className="font-bold text-sm flex-1 min-w-[130px]">{a.disciplina}</span>
              <select aria-label={`Professor de ${a.disciplina}`} value={a.professorId} onChange={(e) => mudar(a.id, "professorId", e.target.value)} className={`${CAMPO} max-w-[190px]`}>
                {!professores.some((p) => p.id === a.professorId) && <option value={a.professorId}>{a.professor}</option>}
                {professores.map((p) => (
                  <option key={p.id} value={p.id}>{p.nome}</option>
                ))}
              </select>
              <select aria-label={`Dia de ${a.disciplina}`} value={a.diaSemana} onChange={(e) => mudar(a.id, "diaSemana", e.target.value)} className={CAMPO}>
                {!DIAS_GRADE.includes(a.diaSemana) && <option value={a.diaSemana}>{a.diaSemana}</option>}
                {DIAS_GRADE.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <input type="time" required aria-label={`Início de ${a.disciplina}`} value={a.horaInicio} onChange={(e) => mudar(a.id, "horaInicio", e.target.value)} className={`${CAMPO} w-[110px]`} />
              <input type="time" required aria-label={`Término de ${a.disciplina}`} value={a.horaFim} onChange={(e) => mudar(a.id, "horaFim", e.target.value)} className={`${CAMPO} w-[110px]`} />
              <button type="button" onClick={() => setAulas((lista) => lista.filter((x) => x.id !== a.id))} className="text-xs font-bold text-ink-soft hover:text-terracotta">
                Não copiar
              </button>
            </div>
          ))}
        </div>
      </div>

      <label className="text-sm font-bold flex flex-col gap-1.5">
        Grupo de WhatsApp da turma nova (opcional)
        <input value={whatsappLink} onChange={(e) => setWhatsappLink(e.target.value)} placeholder="O link da turma original não é copiado" className={`${CAMPO} font-normal`} />
      </label>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={aberta} onChange={(e) => setAberta(e.target.checked)} className="w-4 h-4" />
        Deixar aberta para inscrições no site
      </label>
      {erro && <p role="alert" className="text-sm text-terracotta font-semibold">{erro}</p>}
      <button type="submit" disabled={pendente} className="self-start font-extrabold text-sm px-5 py-2.5 rounded-full bg-yellow text-yellow-ink disabled:opacity-60">
        {pendente ? "Criando…" : "Criar turma duplicada"}
      </button>
    </form>
  );
}
