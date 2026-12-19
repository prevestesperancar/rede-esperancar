"use client";

import { CONTROLE_BOTAO } from "@/components/gestao/controles";

// Exporta a lista de presença da turma escolhida no filtro da própria página.
// Sem turma escolhida, o botão fica desativado (não há um segundo seletor).
export function ExportarPresencaButton({ turmaAtual }: { turmaAtual?: string }) {
  if (!turmaAtual) {
    return (
      <span
        title="Escolha uma turma no filtro para exportar a lista de presença"
        className={`${CONTROLE_BOTAO} opacity-50 cursor-not-allowed`}
      >
        Exportar lista de presença
      </span>
    );
  }
  return (
    <a href={`/api/exportar-estudantes?turmaId=${turmaAtual}`} className={CONTROLE_BOTAO}>
      Exportar lista de presença
    </a>
  );
}
