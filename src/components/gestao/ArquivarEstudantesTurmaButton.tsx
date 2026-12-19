"use client";

import { useTransition, useState } from "react";
import { arquivarEstudantesDaTurma } from "@/actions/gestao";

// Torna ex-alunos todos os estudantes da turma (ou reativa). Nada é apagado.
export function ArquivarEstudantesTurmaButton({ turmaId, total }: { turmaId: string; total: number }) {
  const [pendente, iniciar] = useTransition();
  const [mensagem, setMensagem] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <button
        type="button"
        disabled={pendente || total === 0}
        onClick={() => {
          if (!window.confirm(`Tornar ex-alunos os ${total} estudante(s) desta turma? Os dados e o histórico são mantidos.`)) return;
          setMensagem(null);
          iniciar(async () => {
            try {
              const n = await arquivarEstudantesDaTurma(turmaId, true);
              setMensagem(`${n} estudante(s) agora são ex-alunos.`);
            } catch (e) {
              setMensagem(e instanceof Error ? e.message : "Não foi possível concluir.");
            }
          });
        }}
        className="text-xs font-bold px-3.5 py-2 rounded-full border border-ink text-ink disabled:opacity-40"
      >
        {pendente ? "Salvando…" : "Tornar ex-alunos (turma inteira)"}
      </button>
      {mensagem && <span className="text-xs font-semibold text-ink-soft">{mensagem}</span>}
    </div>
  );
}
