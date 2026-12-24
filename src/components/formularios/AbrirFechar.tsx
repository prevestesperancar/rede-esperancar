"use client";

import { useState, useTransition } from "react";
import { alternarFormularioAtivo } from "@/actions/formularios";

export function AbrirFechar({ formularioId, ativo }: { formularioId: string; ativo: boolean }) {
  const [erro, setErro] = useState<string | null>(null);
  const [pending, iniciar] = useTransition();
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button" role="switch" aria-checked={ativo} disabled={pending}
        onClick={() => iniciar(async () => { try { setErro((await alternarFormularioAtivo(formularioId)).erro ?? null); } catch { setErro("Não foi possível mudar agora. Tente de novo."); } })}
        className="inline-flex items-center gap-2.5 text-sm font-bold disabled:opacity-60"
      >
        <span aria-hidden="true" className={`relative w-10 h-6 rounded-full transition-colors ${ativo ? "bg-teal" : "bg-border-strong"}`}><span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-[left] ${ativo ? "left-5" : "left-1"}`} /></span>
        {ativo ? "Aceitando respostas" : "Fechado para respostas"}
      </button>
      {erro && <p role="alert" className="text-sm font-semibold text-terracotta max-w-[420px]">{erro}</p>}
    </div>
  );
}
