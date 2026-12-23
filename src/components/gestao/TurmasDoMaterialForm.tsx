"use client";

import { useActionState } from "react";
import { atualizarTurmasDoMaterial } from "@/actions/gestao";
import { TurmasMaterialInput, type TurmaOpcao } from "@/components/gestao/TurmasMaterialInput";

export function TurmasDoMaterialForm({
  materialId,
  turmas,
  todas,
  escolhidas,
}: {
  materialId: string;
  turmas: TurmaOpcao[];
  todas: boolean;
  escolhidas: string[];
}) {
  const [msg, action, pending] = useActionState(atualizarTurmasDoMaterial, undefined);
  return (
    <details className="mb-3">
      <summary className="cursor-pointer list-none text-xs font-bold text-terracotta">Mudar turmas</summary>
      <form action={action} className="mt-3 flex flex-col gap-3 items-start">
        <input type="hidden" name="materialId" value={materialId} />
        <TurmasMaterialInput turmas={turmas} todasInicial={todas} escolhidasIniciais={escolhidas} />
        <button type="submit" disabled={pending} className="font-bold text-xs px-4 py-2 rounded-full bg-yellow text-yellow-ink disabled:opacity-60">
          {pending ? "Salvando…" : "Salvar turmas"}
        </button>
        {msg && <p role="status" className={`text-xs font-semibold ${msg === "Turmas atualizadas!" ? "text-teal" : "text-terracotta"}`}>{msg}</p>}
      </form>
    </details>
  );
}
