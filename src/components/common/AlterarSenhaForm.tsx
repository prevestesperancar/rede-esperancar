"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { alterarSenha } from "@/actions/auth";

export function AlterarSenhaForm() {
  const [message, action, pending] = useActionState(alterarSenha, undefined);
  const alterada = useSearchParams().get("senha") === "alterada" && !message && !pending;

  return (
    <form action={action} className="flex flex-col gap-3">
      <input
        name="senhaAtual"
        type="password"
        placeholder="Senha atual"
        required
        className="rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink"
      />
      <input
        name="senhaNova"
        type="password"
        placeholder="Nova senha (mín. 8, com letra e número)"
        required
        className="rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink"
      />
      {message && <p role="alert" className="text-sm font-semibold text-terracotta">{message}</p>}
      {alterada && (
        <p role="status" className="text-sm font-semibold text-teal">
          Senha alterada! Os outros aparelhos foram desconectados.
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="self-start font-bold text-sm px-5 py-2.5 rounded-full border border-border-strong disabled:opacity-60"
      >
        {pending ? "Salvando…" : "Alterar senha"}
      </button>
    </form>
  );
}
