"use client";

import { useRouter, useSearchParams } from "next/navigation";

export function FiltroTurmaEstudantes({
  turmas,
  turmaAtual,
}: {
  turmas: { id: string; nome: string; periodo: string }[];
  turmaAtual?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  return (
    <select
      value={turmaAtual ?? ""}
      onChange={(e) => {
        const params = new URLSearchParams(searchParams.toString());
        if (e.target.value) params.set("turma", e.target.value);
        else params.delete("turma");
        router.push(`/gestao/estudantes?${params.toString()}`);
      }}
      className="rounded-full border border-border-strong px-3.5 py-2 text-xs font-bold outline-none focus:border-ink bg-surface"
    >
      <option value="">Turma: todas</option>
      {turmas.map((t) => (
        <option key={t.id} value={t.id}>
          {t.nome} — {t.periodo}
        </option>
      ))}
    </select>
  );
}
