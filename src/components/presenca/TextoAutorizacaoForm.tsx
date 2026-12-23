"use client";

import { useState, useTransition } from "react";
import { salvarTextoAutorizacao } from "@/actions/presenca";

export function TextoAutorizacaoForm({ inicial }: { inicial: string }) {
  const [texto, setTexto] = useState(inicial);
  const [r, setR] = useState<{ ok: boolean; mensagem: string } | null>(null);
  const [indo, comecar] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (inicial && !confirm("Ao mudar o texto, todos os estudantes precisam autorizar de novo. Publicar?")) return;
        comecar(async () => setR(await salvarTextoAutorizacao(texto).catch(() => ({ ok: false, mensagem: "Sem conexão. Tente de novo." }))));
      }}
    >
      <label className="block text-sm font-bold mb-3">Texto de autorização
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={16} maxLength={20000} className="block w-full mt-1.5 rounded-2xl border border-border-strong bg-surface p-4 font-normal outline-none focus:border-ink" />
      </label>
      <button disabled={indo || !texto.trim() || texto.trim() === inicial} className="rounded-full bg-yellow text-yellow-ink font-extrabold text-sm px-5 py-2.5 disabled:opacity-40">{indo ? "Publicando…" : "Publicar texto"}</button>
      {r && <p role="status" className={`text-sm font-bold mt-3 ${r.ok ? "text-teal" : "text-terracotta"}`}>{r.mensagem}</p>}
    </form>
  );
}
