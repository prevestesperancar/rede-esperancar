"use client";

import { CONTROLE_SELECT, CONTROLE_BOTAO } from "@/components/gestao/controles";

import { useState } from "react";

export function ExportarPresencaButton({ turmas }: { turmas: { id: string; nome: string }[] }) {
  const [turmaId, setTurmaId] = useState(turmas[0]?.id ?? "");

  if (turmas.length === 0) {
    return <p className="text-sm text-ink-faint">Nenhuma turma cadastrada ainda.</p>;
  }

  return (
    <div className="flex items-center gap-2">
      <select
        value={turmaId}
        onChange={(e) => setTurmaId(e.target.value)}
        className={CONTROLE_SELECT}
      >
        {turmas.map((t) => (
          <option key={t.id} value={t.id}>
            {t.nome}
          </option>
        ))}
      </select>
      <a
        href={`/api/exportar-estudantes?turmaId=${turmaId}`}
        className={CONTROLE_BOTAO}
      >
         Exportar lista de presença
      </a>
    </div>
  );
}
