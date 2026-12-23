"use client";

import { useActionState, useState } from "react";
import { editarTurma, atualizarTurmaWhatsapp } from "@/actions/gestao";
import { HorariosTurmaInput } from "@/components/gestao/HorariosTurmaInput";
import { diasDoTexto, erroNosHorarios, type HorarioDia } from "@/lib/horario-turma";

export function EditarTurmaForm({
  turmaId,
  nome,
  periodo,
  horarios: horariosSalvos,
  capacidade,
  whatsappLink,
}: {
  turmaId: string;
  nome: string;
  periodo: string;
  horarios: HorarioDia[];
  capacidade: number;
  whatsappLink: string | null;
}) {
  const [msgDados, actionDados, pendingDados] = useActionState(editarTurma, undefined);
  const [horarios, setHorarios] = useState<HorarioDia[]>(horariosSalvos.length ? horariosSalvos : diasDoTexto(periodo));
  const [erroLocal, setErroLocal] = useState<string | null>(null);
  const msg = erroLocal ?? msgDados;
  const [msgWpp, actionWpp, pendingWpp] = useActionState(atualizarTurmaWhatsapp, undefined);

  return (
    <div className="flex flex-col gap-2.5 mt-3">
      <form
        action={actionDados}
        onSubmit={(e) => {
          const erro = erroNosHorarios(horarios);
          setErroLocal(erro);
          if (erro) e.preventDefault();
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <input type="hidden" name="turmaId" value={turmaId} />
        <input
          name="nome"
          defaultValue={nome}
          required
          className="w-[180px] rounded-xl border border-border-strong px-3 py-2 text-sm outline-none focus:border-ink"
        />
        <input
          name="capacidade"
          type="number"
          min={1}
          defaultValue={capacidade}
          required
          className="w-[90px] rounded-xl border border-border-strong px-3 py-2 text-sm outline-none focus:border-ink"
        />
        <div className="w-full my-2">
          <HorariosTurmaInput horarios={horarios} onChange={setHorarios} />
          {horariosSalvos.length === 0 && (
            <p className="text-xs text-ink-soft mt-2">Esta turma está só com o texto “{periodo}”. Confira os dias, informe os horários e salve.</p>
          )}
        </div>
        <button
          type="submit"
          disabled={pendingDados}
          className="font-bold text-xs px-4 py-2 rounded-full bg-yellow text-yellow-ink disabled:opacity-60"
        >
          {pendingDados ? "Salvando…" : "Salvar dados"}
        </button>
        {msg && <span role="status" className={`text-xs font-semibold ${msg === "Turma atualizada!" ? "text-teal" : "text-terracotta"}`}>{msg}</span>}
      </form>

      <form action={actionWpp} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="turmaId" value={turmaId} />
        <input
          name="whatsappLink"
          defaultValue={whatsappLink ?? ""}
          placeholder="Link do grupo de WhatsApp"
          className="flex-1 min-w-[220px] rounded-xl border border-border-strong px-3 py-2 text-sm outline-none focus:border-ink"
        />
        <button
          type="submit"
          disabled={pendingWpp}
          className="font-bold text-xs px-4 py-2 rounded-full bg-teal/10 text-teal disabled:opacity-60"
        >
          {pendingWpp ? "Salvando…" : "Salvar link"}
        </button>
        {msgWpp && <span className="text-xs text-teal font-semibold">{msgWpp}</span>}
      </form>
    </div>
  );
}
