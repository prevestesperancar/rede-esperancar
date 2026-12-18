"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";

type NucleoBusca = {
  id: string;
  nome: string;
  slug: string;
  cidade: string;
  estado: string;
  bairro: string;
  fotoUrl: string | null;
};

// Busca textual por cidade ou bairro. Não usa GPS do visitante.
// Ordem de proximidade por coordenadas ficará pra quando os núcleos tiverem
// latitude/longitude confirmadas.
export function BuscaNucleos({ nucleos }: { nucleos: NucleoBusca[] }) {
  const [termo, setTermo] = useState("");

  const resultados = useMemo(() => {
    const t = termo.trim().toLowerCase();
    if (!t) return [];
    return nucleos.filter(
      (n) => n.cidade.toLowerCase().includes(t) || n.bairro.toLowerCase().includes(t)
    );
  }, [termo, nucleos]);

  return (
    <div>
      <label htmlFor="busca-nucleo" className="block text-sm font-bold mb-2">
        Digite sua cidade ou bairro
      </label>
      <input
        id="busca-nucleo"
        type="search"
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        placeholder="Ex: Maracanã, Rio de Janeiro..."
        className="w-full max-w-xl rounded-full border border-border-strong bg-surface px-5 py-3.5 text-base outline-none transition-shadow focus:border-ink focus:shadow-[0_0_0_4px_rgba(241,151,0,0.25)]"
      />

      {termo.trim() && (
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-5" aria-live="polite">
          {resultados.map((n) => (
            <Link
              key={n.id}
              href={`/nucleos/${n.slug}`}
              className="group block overflow-hidden bg-surface border border-border rounded-[18px] shadow-sm hover:-translate-y-1 transition-transform"
            >
              <div className="relative aspect-[16/10] bg-ink">
                {n.fotoUrl && (
                  <Image src={n.fotoUrl} alt={n.nome} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />
                )}
              </div>
              <div className="p-5">
                <div className="font-extrabold text-[17px]">{n.nome}</div>
                <div className="text-[13px] text-ink-faint font-mono mt-1">
                  {n.bairro}, {n.cidade} — {n.estado}
                </div>
                <div className="mt-4 text-[13px] font-bold text-terracotta group-hover:translate-x-1 transition-transform">
                  Ver o pré-vestibular →
                </div>
              </div>
            </Link>
          ))}
          {resultados.length === 0 && (
            <p className="text-sm text-ink-faint">Nenhum núcleo encontrado nessa cidade ou bairro.</p>
          )}
        </div>
      )}
    </div>
  );
}
