"use client";

import { CONTROLE_SELECT } from "@/components/gestao/controles";
import { useRouter, useSearchParams } from "next/navigation";

export function FiltroBolsistaEstudantes({ bolsistaAtual }: { bolsistaAtual?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  return (
    <select
      defaultValue={bolsistaAtual ?? ""}
      onChange={(e) => {
        const params = new URLSearchParams(searchParams.toString());
        if (e.target.value) params.set("bolsista", e.target.value);
        else params.delete("bolsista");
        router.push(`/gestao/estudantes?${params.toString()}`);
      }}
      className={CONTROLE_SELECT}
    >
      <option value="">Bolsista: todos</option>
      <option value="sim">Bolsistas</option>
      <option value="nao">Não bolsistas</option>
    </select>
  );
}
