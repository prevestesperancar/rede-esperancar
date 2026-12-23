"use client";

import { useActionState } from "react";
import { atualizarAreasPedagogicas } from "@/actions/gestao";
import { AREAS_PEDAGOGICAS } from "@/lib/pedagogico";

export function AreasPedagogicasForm({ userId, areas }: { userId: string; areas: string[] }) {
  const [mensagem, action, pending] = useActionState(atualizarAreasPedagogicas, undefined);

  return (
    <form action={action} className="mt-3 pt-3 border-t border-border">
      <input type="hidden" name="userId" value={userId} />
      <div className="font-bold text-xs mb-2">O que esta pessoa pode acessar</div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2" key={areas.join()}>
        {AREAS_PEDAGOGICAS.map((a) => (
          <label key={a.id} className="flex items-start gap-2.5 rounded-xl border border-border p-2.5 cursor-pointer hover:bg-paper">
            <input type="checkbox" name="areas" value={a.id} defaultChecked={areas.includes(a.id)} className="mt-0.5 w-4 h-4 shrink-0 accent-teal" />
            <span>
              <span className="block text-xs font-bold">{a.rotulo}</span>
              <span className="block text-[11px] text-ink-faint">{a.descricao}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="text-[11px] text-ink-faint mt-2">
        Sempre bloqueados: inscrições, usuários e senhas, renda, raça/cor, observações internas, planilha de inscritos e pasta do Drive.
      </p>
      <div className="flex items-center gap-3 mt-2.5">
        <button type="submit" disabled={pending} className="text-[11px] font-bold px-3 py-1.5 rounded-full bg-yellow text-yellow-ink disabled:opacity-60">
          {pending ? "Salvando…" : "Salvar áreas"}
        </button>
        {mensagem && <span role="status" className="text-[11px] text-teal font-semibold">{mensagem}</span>}
      </div>
    </form>
  );
}
