"use client";

import { useState, useTransition } from "react";
import { arquivarEstudante } from "@/actions/gestao";

// Arquiva o estudante (ex-aluno) ou reativa. Nada é apagado.
export function ArquivarEstudanteButton({ estudanteId, arquivado }: { estudanteId: string; arquivado: boolean }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={pendente}
        onClick={() => {
          const msg = arquivado
            ? "Reativar este estudante na lista de ativos?"
            : "Arquivar este estudante como ex-aluno? Os dados e o histórico são mantidos.";
          if (!window.confirm(msg)) return;
          setErro(null);
          iniciar(async () => {
            try {
              await arquivarEstudante(estudanteId, !arquivado);
            } catch (e) {
              setErro(e instanceof Error ? e.message : "Não foi possível alterar.");
            }
          });
        }}
        className="self-start text-sm font-bold px-5 py-2.5 rounded-full border-2 border-ink text-ink disabled:opacity-60"
      >
        {pendente ? "Salvando…" : arquivado ? "Reativar estudante" : "Arquivar como ex-aluno"}
      </button>
      {erro && <p className="text-xs font-semibold text-terracotta">{erro}</p>}
    </div>
  );
}
