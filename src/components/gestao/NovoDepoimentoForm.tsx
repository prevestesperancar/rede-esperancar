"use client";

import { useActionState } from "react";
import { criarDepoimento, editarDepoimento } from "@/actions/gestao";
import { CampoArquivo } from "@/components/common/CampoArquivo";
import { TAMANHO_MAXIMO_FOTO } from "@/lib/upload-limits";

type Historia = { id: string; nome: string; curso: string | null; universidade: string | null; quote: string; fotoUrl: string | null };

// Serve para criar e, quando recebe uma história, para editar.
export function NovoDepoimentoForm({ historia }: { historia?: Historia }) {
  const [error, action, pending] = useActionState(historia ? editarDepoimento : criarDepoimento, undefined);

  return (
    <form action={action} className={historia ? "flex flex-col gap-3 mt-3" : "bg-surface border border-border rounded-[18px] p-5 mb-6 flex flex-col gap-3"}>
      {historia ? <input type="hidden" name="depoimentoId" value={historia.id} /> : <div className="font-extrabold text-[15px]">Nova história</div>}
      <div className={`grid gap-3 ${historia ? "" : "sm:grid-cols-2"}`}>
        <input
          name="nome"
          defaultValue={historia?.nome ?? ""}
          placeholder="Nome"
          required
          className="rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink"
        />
        <input
          name="curso"
          defaultValue={historia?.curso ?? ""}
          placeholder="Curso"
          className="rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink"
        />
      </div>
      <input
        name="universidade"
        defaultValue={historia?.universidade ?? ""}
        placeholder="Universidade"
        className="rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink"
      />
      <div>
        <label className="block text-xs font-bold text-ink-faint uppercase tracking-wide mb-1">
          {historia?.fotoUrl ? "Trocar foto (opcional)" : "Foto (opcional)"}
        </label>
        <CampoArquivo
          name="foto"
          accept="image/*"
          tamanhoMaximo={TAMANHO_MAXIMO_FOTO}
          className="w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink file:mr-3 file:rounded-full file:border-0 file:bg-yellow file:text-yellow-ink file:font-bold file:text-xs file:px-3 file:py-1.5"
        />
        {historia?.fotoUrl && (
          <label className="flex items-center gap-2 text-xs font-semibold mt-2">
            <input type="checkbox" name="removerFoto" className="w-4 h-4" />
            Remover a foto atual
          </label>
        )}
      </div>
      <textarea
        name="quote"
        defaultValue={historia?.quote ?? ""}
        placeholder="Depoimento"
        required
        rows={historia ? 6 : 3}
        className="rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink resize-none"
      />
      {error && <p role="status" className={`text-sm font-semibold ${error === "História atualizada!" ? "text-teal" : "text-terracotta"}`}>{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="self-start font-extrabold text-sm px-5 py-2.5 rounded-full bg-yellow text-yellow-ink disabled:opacity-60"
      >
        {pending ? "Salvando…" : historia ? "Salvar história" : "Adicionar história"}
      </button>
    </form>
  );
}
