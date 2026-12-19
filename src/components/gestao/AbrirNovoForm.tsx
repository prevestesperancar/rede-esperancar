"use client";

import { useState, type ReactNode } from "react";

// Botão no canto superior direito que abre o formulário de cadastro só
// quando clicado. Fechar: o botão "Fechar" ou o mesmo botão de novo.
export function AbrirNovoForm({
  rotulo,
  children,
  aberto = false,
}: {
  rotulo: string;
  children: ReactNode;
  aberto?: boolean;
}) {
  const [mostrar, setMostrar] = useState(aberto);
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
