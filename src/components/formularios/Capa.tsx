"use client";

import { useState } from "react";
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";

// Faixa de 4 por 1, como no Google Forms: o que passar disso em cima e embaixo é cortado por igual.
export function ImagemCapa({ url }: { url: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="block w-full aspect-[4/1] object-cover rounded-[14px]" />;
}

async function prepararCapa(arquivo: File): Promise<Blob | null> {
  const img = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  const escala = Math.min(1, 1600 / img.width, 1600 / img.height);
  const tela = document.createElement("canvas");
  tela.width = Math.round(img.width * escala);
  tela.height = Math.round(img.height * escala);
  const c = tela.getContext("2d")!;
  c.fillStyle = "#fff"; // fundo transparente vira branco, não preto
  c.fillRect(0, 0, tela.width, tela.height);
  c.drawImage(img, 0, 0, tela.width, tela.height);
  return new Promise((ok) => tela.toBlob(ok, "image/jpeg", 0.86));
}

export function EscolherCapa({ formularioId, url, mudar }: { formularioId: string; url: string | null; mudar: (url: string | null) => void }) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const enviar = async (arquivo: File) => {
    setErro(null);
    setEnviando(true);
    try {
      const imagem = await prepararCapa(arquivo).catch(() => null);
      if (!imagem) return setErro("Não foi possível abrir esta imagem. Use JPG, PNG ou WebP.");
      const r = await fetch(`/api/formularios/capa?formulario=${encodeURIComponent(formularioId)}`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: imagem });
      const d = (await r.json()) as { url?: string; erro?: string };
      if (d.url) mudar(d.url);
      else setErro(d.erro ?? "Não foi possível enviar a capa agora. Tente de novo.");
    } catch {
      setErro("Não foi possível enviar a capa. Confira a internet e tente de novo.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 px-5 sm:px-6 pt-4 text-sm">
        <label className={`inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface px-4 py-2 font-bold cursor-pointer hover:border-ink focus-within:border-ink ${enviando ? "opacity-50 pointer-events-none" : ""}`}>
          {enviando ? <LoaderCircle className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="w-4 h-4" aria-hidden="true" />}
          {enviando ? "Enviando…" : url ? "Trocar capa" : "Adicionar capa"}
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={enviando} className="sr-only" onChange={(e) => { const a = e.target.files?.[0]; e.target.value = ""; if (a) enviar(a); }} />
        </label>
        {url && <button type="button" onClick={() => mudar(null)} className="inline-flex items-center gap-2 rounded-full px-3 py-2 font-bold text-ink-soft hover:text-ink"><Trash2 className="w-4 h-4" aria-hidden="true" />Remover capa</button>}
        <span className="text-xs text-ink-soft">Tamanho ideal: 1600 x 400. Em outras medidas, aparece a faixa do meio.</span>
        {erro && <span role="alert" className="w-full font-semibold text-terracotta">{erro}</span>}
      </div>
    </div>
  );
}
