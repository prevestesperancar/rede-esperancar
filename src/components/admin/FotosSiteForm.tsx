"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser, SUPABASE_UPLOADS_BUCKET } from "@/lib/supabase-browser";
import { SECOES_FOTO, type SecaoFoto } from "@/lib/fotos-site";
import { adicionarFotoSite, removerFotoSite } from "@/actions/fotos-site";

type Foto = { id: string; url: string; legenda: string | null };

export function FotosSiteForm({ fotosPorSecao }: { fotosPorSecao: Record<SecaoFoto, Foto[]> }) {
  const router = useRouter();
  const [secao, setSecao] = useState<SecaoFoto>("monitorias");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(e.target.files ?? []);
    if (arquivos.length === 0) return;
    setEnviando(true);
    setErro(null);
    try {
      for (const arquivo of arquivos) {
        if (arquivo.size > 8 * 1024 * 1024) throw new Error(`"${arquivo.name}" tem mais de 8MB.`);
        const r = await fetch("/api/upload-site-foto", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nomeArquivo: arquivo.name, secao }),
        });
        const dados = await r.json();
        if (!r.ok) throw new Error(dados.error ?? "Falha ao gerar o envio.");
        const { error } = await supabaseBrowser.storage
          .from(SUPABASE_UPLOADS_BUCKET)
          .uploadToSignedUrl(dados.path, dados.token, arquivo);
        if (error) throw new Error(error.message);
        await adicionarFotoSite(secao, dados.publicUrl, null);
      }
      router.refresh();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao enviar.");
    } finally {
      setEnviando(false);
      e.target.value = "";
    }
  }

  async function remover(id: string) {
    setEnviando(true);
    try {
      await removerFotoSite(id);
      router.refresh();
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="bg-surface border border-border rounded-[18px] p-5 mt-8">
      <div className="font-extrabold text-sm mb-1">Fotos das páginas</div>
      <p className="text-xs text-ink-faint mb-4">
        Escolha a página, envie uma ou mais fotos (até 8MB cada). Você pode remover qualquer uma depois.
      </p>
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <select
          value={secao}
          onChange={(e) => setSecao(e.target.value as SecaoFoto)}
          className="rounded-xl border border-border-strong px-3 py-2 text-sm bg-surface"
        >
          {SECOES_FOTO.map((s) => (
            <option key={s.valor} value={s.valor}>
              {s.rotulo}
            </option>
          ))}
        </select>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          onChange={enviar}
          disabled={enviando}
          className="text-xs file:mr-2 file:rounded-full file:border-0 file:bg-paper file:px-3 file:py-1.5 file:font-bold disabled:opacity-60"
        />
        {enviando && <span className="text-xs font-bold text-ink-faint">Enviando…</span>}
      </div>
      {erro && <p className="text-xs font-semibold text-terracotta mb-3">{erro}</p>}

      {SECOES_FOTO.map((s) => (
        <div key={s.valor} className="mb-5">
          <div className="text-[11px] font-bold text-ink-faint uppercase tracking-wide mb-2">
            {s.rotulo} ({fotosPorSecao[s.valor].length})
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {fotosPorSecao[s.valor].map((f) => (
              <div key={f.id} className="flex flex-col gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt="" className="aspect-square w-full object-cover rounded-lg border border-border" />
                <button type="button" onClick={() => remover(f.id)} disabled={enviando} className="text-[11px] font-bold text-terracotta">
                  Remover
                </button>
              </div>
            ))}
            {fotosPorSecao[s.valor].length === 0 && <p className="text-xs text-ink-faint col-span-full">Nenhuma foto ainda.</p>}
          </div>
        </div>
      ))}
    </section>
  );
}
