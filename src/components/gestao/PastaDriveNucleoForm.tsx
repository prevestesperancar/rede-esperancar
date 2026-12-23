"use client";

import { useActionState } from "react";
import { atualizarPastaDriveNucleo } from "@/actions/gestao";

// Só pode ser renderizado para a coordenação do próprio núcleo.
export function PastaDriveNucleoForm({ pastaDriveUrl }: { pastaDriveUrl: string | null }) {
  const [estado, action, pending] = useActionState(atualizarPastaDriveNucleo, undefined);
  const atual = estado?.link ?? pastaDriveUrl ?? "";

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input
        key={atual}
        name="pastaDriveUrl"
        type="url"
        required
        defaultValue={atual}
        aria-label="Link da pasta do Drive"
        placeholder="https://drive.google.com/drive/folders/..."
        className="flex-1 min-w-[220px] rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink"
      />
      <button
        type="submit"
        disabled={pending}
        className="font-extrabold text-sm px-5 py-2.5 rounded-full bg-yellow text-yellow-ink disabled:opacity-60"
      >
        {pending ? "Conferindo…" : "Salvar"}
      </button>
      {pastaDriveUrl && (
        <a href={pastaDriveUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-bold underline">
          Abrir pasta
        </a>
      )}
      {estado && (
        <p role="status" className={`basis-full text-xs font-semibold ${estado.erro ? "text-terracotta" : "text-teal"}`}>
          {estado.erro ?? "Pasta atualizada!"}
        </p>
      )}
    </form>
  );
}
