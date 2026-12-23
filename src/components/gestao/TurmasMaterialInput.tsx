"use client";

import { useState } from "react";

export type TurmaOpcao = { id: string; nome: string; periodo: string };

export function TurmasMaterialInput({
  turmas,
  todasInicial = true,
  escolhidasIniciais = [],
}: {
  turmas: TurmaOpcao[];
  todasInicial?: boolean;
  escolhidasIniciais?: string[];
}) {
  const [todas, setTodas] = useState(todasInicial);
  // Turma arquivada sai das opções; por isso só valem as que ainda aparecem.
  const [ids, setIds] = useState(escolhidasIniciais.filter((id) => turmas.some((t) => t.id === id)));
  const botao = (marcado: boolean) =>
    `text-sm font-bold px-3.5 py-2 rounded-full border text-left ${
      marcado ? "bg-ink text-paper border-ink" : "bg-surface text-ink-soft border-border-strong hover:border-ink"
    }`;

  return (
    <fieldset>
      <legend className="text-sm font-bold mb-2">Quem recebe este material?</legend>
      <input type="hidden" name="todasTurmas" value={todas ? "sim" : "nao"} />
      {!todas && ids.map((id) => <input key={id} type="hidden" name="turmaIds" value={id} />)}
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={todas} onClick={() => { setTodas(true); setIds([]); }} className={botao(todas)}>
          Todas as turmas
        </button>
        {turmas.map((t) => {
          const marcado = !todas && ids.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={marcado}
              title={t.periodo}
              onClick={() => { setTodas(false); setIds(marcado ? ids.filter((i) => i !== t.id) : [...ids, t.id]); }}
              className={botao(marcado)}
            >
              {t.nome}
            </button>
          );
        })}
      </div>
      {!todas && ids.length === 0 && <p className="text-xs text-terracotta font-semibold mt-2">Escolha pelo menos uma turma.</p>}
    </fieldset>
  );
}
