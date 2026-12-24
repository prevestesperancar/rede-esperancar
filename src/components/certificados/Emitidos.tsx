"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2 } from "lucide-react";
import { normalizarNome } from "@/lib/normalizar-nome";
import { CAMPO, CARTAO, SECUNDARIO, lerErro } from "./estilos";

export type LoteEmitido = { lote: string; categoria: string; quando: string; assinado: boolean; pessoas: { id: string; nome: string }[] };

export function Emitidos({ lotes }: { lotes: LoteEmitido[] }) {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [excluindo, setExcluindo] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const alvo = normalizarNome(busca);
  const visiveis = lotes
    .map((l) => ({ ...l, achados: alvo ? l.pessoas.filter((p) => normalizarNome(p.nome).includes(alvo)) : l.pessoas }))
    .filter((l) => l.achados.length);

  async function excluir(id: string) {
    setErro(null);
    try {
      const r = await fetch(`/api/certificados?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!r.ok) return setErro(await lerErro(r));
      setExcluindo(null);
      router.refresh();
    } catch {
      setErro("Não foi possível excluir: confira a internet e tente de novo.");
    }
  }

  return (
    <section className={CARTAO}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="text-lg font-extrabold">Já gerados</h2>
        {lotes.length > 0 && <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo nome" aria-label="Buscar certificado pelo nome" className={`${CAMPO} sm:w-64`} />}
      </div>
      {erro && <p role="alert" className="mb-3 text-sm font-semibold text-terracotta">{erro}</p>}
      {!visiveis.length && <p className="text-sm text-ink-soft">{lotes.length ? "Nenhum certificado com esse nome." : "Os certificados que você gerar ficam guardados aqui para baixar de novo."}</p>}
      <div className="flex flex-col divide-y divide-border">
        {visiveis.map((l) => (
          <details key={l.lote} open={!!alvo || undefined} className="py-3">
            <summary className="flex flex-wrap items-center justify-between gap-3 cursor-pointer">
              <span className="text-sm">
                <b className="font-extrabold">{l.categoria}</b> · {l.pessoas.length === 1 ? l.pessoas[0].nome : `${l.pessoas.length} certificados`} · {l.quando}
                {!l.assinado && <span className="text-ink-soft"> · para assinar à mão</span>}
              </span>
              <a href={`/api/certificados?lote=${l.lote}`} download className={SECUNDARIO}><Download className="w-4 h-4" aria-hidden="true" />{l.pessoas.length === 1 ? "Baixar" : "Baixar todos"}</a>
            </summary>
            <ul className="mt-2 flex flex-col">
              {l.achados.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 pl-4 text-sm">
                  <span>{p.nome}</span>
                  {excluindo === p.id ? (
                    <span className="flex items-center gap-3">
                      Excluir de vez?
                      <button type="button" className="font-extrabold text-terracotta" onClick={() => excluir(p.id)}>Excluir</button>
                      <button type="button" className="font-bold" onClick={() => setExcluindo(null)}>Cancelar</button>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <a href={`/api/certificados?id=${p.id}`} download aria-label={`Baixar certificado de ${p.nome}`} className="p-2 rounded-full hover:bg-paper"><Download className="w-4 h-4" aria-hidden="true" /></a>
                      <button type="button" aria-label={`Excluir certificado de ${p.nome}`} onClick={() => setExcluindo(p.id)} className="p-2 rounded-full hover:bg-paper"><Trash2 className="w-4 h-4" aria-hidden="true" /></button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </section>
  );
}
