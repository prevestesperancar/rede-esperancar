"use client";

import { useEffect, useRef, type ReactNode } from "react";

export const BOTAO = "font-extrabold text-sm px-5 py-2.5 rounded-full bg-yellow text-yellow-ink disabled:opacity-40";
export const BOTAO_CLARO = "font-bold text-sm px-5 py-2.5 rounded-full border border-border-strong text-ink-soft hover:text-ink disabled:opacity-40";
export const CAMPO = "w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-ink";

export function Janela({ titulo, fechar, larga = false, children }: { titulo: string; fechar: () => void; larga?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        fechar();
      }}
      className={`m-auto ${larga ? "w-[min(600px,calc(100vw-2rem))]" : "w-[min(440px,calc(100vw-2rem))]"} max-h-[85vh] overflow-y-auto rounded-[18px] bg-surface text-ink p-6 backdrop:bg-ink/50`}
    >
      <h2 className="font-display text-xl mb-3 break-words">{titulo}</h2>
      {children}
    </dialog>
  );
}
