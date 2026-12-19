"use client";

import { useState, type ReactNode } from "react";
import { CONTROLE_PRIMARIO } from "@/components/gestao/controles";

// Botão no canto superior direito que abre o formulário de cadastro só
// quando clicado. Fechar: o botão "Fechar" ou o mesmo botão de novo.
export function AbrirNovoForm({
  rotulo,
  children,
  aberto = false,
  inline = false,
}: {
  rotulo: string;
  children: ReactNode;
  aberto?: boolean;
  inline?: boolean;
}) {
  const [mostrar, setMostrar] = useState(aberto);
  const botao = (
    <button
      type="button"
      onClick={() => setMostrar((v) => !v)}
      aria-expanded={mostrar}
      className={CONTROLE_PRIMARIO}
    >
      {mostrar ? "Fechar" : `+ ${rotulo}`}
    </button>
  );
  if (inline) {
    // Para uso dentro de uma barra de controles: o painel ocupa a linha inteira abaixo.
    return (
      <>
        {botao}
        {mostrar && <div className="basis-full mt-2 bg-surface border border-border rounded-[18px] p-5">{children}</div>}
      </>
    );
  }
  return (
    <div className="mb-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setMostrar((v) => !v)}
          aria-expanded={mostrar}
          className="inline-flex items-center gap-2 font-extrabold text-sm px-5 py-2.5 rounded-full bg-yellow text-yellow-ink hover:shadow-[0_10px_22px_-12px_rgba(241,151,0,0.8)] transition-shadow"
        >
          {mostrar ? "Fechar" : `+ ${rotulo}`}
        </button>
      </div>
      {mostrar && (
        <div className="mt-4 bg-surface border border-border rounded-[18px] p-5">{children}</div>
      )}
    </div>
  );
}
