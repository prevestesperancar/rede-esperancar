"use client";

import { useState } from "react";
import { Pergunta } from "@/components/vestibular/Pergunta";
import {
  CAMPOS_NOTA, COTAS_UERJ, ISENCOES, MARCOS, etapasAbertas, marcosDo, nomeDoExame, prazoLegivel, type Direito, type Etapa, type Exame, type Resposta,
} from "@/lib/vestibular";

const NOME_ETAPA: Record<Etapa, string> = { INSCRICAO: "Inscrição", PROVA: "Prova", RESULTADO: "Resultado" };

function resumo(e: Exame, etapa: Etapa, r?: Resposta) {
  if (etapa === "INSCRICAO") {
    if (r?.inscrito == null) return "Ainda não respondida";
    if (!r.inscrito) return "Não me inscrevi";
    return ["Me inscrevi", `isenção: ${ISENCOES[r.isencao as keyof typeof ISENCOES]?.toLowerCase() ?? "sem resposta"}`, ...(r.cota ? [`cota: ${COTAS_UERJ[r.cota as keyof typeof COTAS_UERJ]}`] : [])].join(" · ");
  }
  if (etapa === "PROVA") return r?.fez == null ? "Ainda não respondida" : r.fez ? "Fiz a prova" : "Não fiz a prova";
  if (r?.conceito) return `Conceito ${r.conceito}`;
  return r?.notas ? CAMPOS_NOTA[e.tipo]!.map((c) => `${c.rotulo}: ${String(r.notas![c.id]).replace(".", ",")}`).join(" · ") : "Ainda não respondido";
}

export function MeuExame({ exame, resposta, direito, hoje }: { exame: Exame; resposta?: Resposta; direito: Direito; hoje: string }) {
  const [editando, setEditando] = useState<Etapa | null>(null);
  const datas = [...marcosDo(exame.tipo).flatMap((m) => (exame.datas[m] ? [{ titulo: MARCOS[m] as string, ...exame.datas[m]! }] : [])), ...(exame.datas.outras ?? [])];
  return (
    <section className="bg-surface border border-border rounded-[18px] p-5 mb-4">
      <h2 className="font-extrabold text-base mb-3">{nomeDoExame(exame)}</h2>
      <ul className="text-sm mb-4">
        {datas.map((d, i) => (
          <li key={i} className={`flex justify-between gap-3 py-1.5 border-b border-border last:border-b-0 ${(d.fim ?? d.inicio) < hoje ? "text-ink-faint" : ""}`}>
            <span>{d.titulo}</span><span className="font-bold text-right">{prazoLegivel(d)}</span>
          </li>
        ))}
      </ul>
      {etapasAbertas(exame, resposta, hoje).map((etapa) => (
        <div key={etapa} className="py-2.5 border-t border-border">
          <div className="flex items-start justify-between gap-3 text-sm">
            <span><b className="block">{NOME_ETAPA[etapa]}</b>{resumo(exame, etapa, resposta)}</span>
            <button type="button" aria-expanded={editando === etapa} onClick={() => setEditando(editando === etapa ? null : etapa)} className="font-bold underline flex-shrink-0 py-1">{editando === etapa ? "Fechar" : "Mudar"}</button>
          </div>
          {editando === etapa && <div className="mt-4"><Pergunta exame={exame} etapa={etapa} resposta={resposta} direito={direito} hoje={hoje} aoSalvar={() => setEditando(null)} /></div>}
        </div>
      ))}
    </section>
  );
}
