"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import { tamanhoLegivel, tipoDoArquivo, type ItemVisto } from "@/lib/drive";
import { Desenho, enderecoDoArquivo } from "@/components/drive/pecas";

function Texto({ url }: { url: string }) {
  const [t, setT] = useState("Carregando…");
  useEffect(() => {
    const parar = new AbortController();
    fetch(url, { signal: parar.signal }).then(async (r) => setT(r.ok ? (await r.text()).slice(0, 500_000) : "Não foi possível abrir."), () => !parar.signal.aborted && setT("Não foi possível abrir."));
    return () => parar.abort();
  }, [url]);
  return <pre className="w-[min(860px,100%)] h-full overflow-auto whitespace-pre-wrap break-words rounded-xl bg-surface text-ink p-6 text-sm">{t}</pre>;
}

export function Visualizador({ item, anterior, proximo, fechar }: { item: ItemVisto; anterior?: () => void; proximo?: () => void; fechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const url = enderecoDoArquivo(item.id, `?v=${encodeURIComponent(item.modificadoEm)}`);
  const tipo = tipoDoArquivo(item.nome, item.mime);
  const seta = "absolute top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-paper text-ink flex items-center justify-center shadow-lg";
  return (
    <dialog
      ref={ref} aria-label={item.nome}
      onCancel={(e) => { e.preventDefault(); fechar(); }}
      onKeyDown={(e) => { if (e.key === "ArrowLeft") anterior?.(); if (e.key === "ArrowRight") proximo?.(); }}
      className="m-0 w-screen h-dvh max-w-none max-h-none bg-ink text-paper p-0 open:flex flex-col"
    >
      <header className="flex items-center gap-3 px-5 py-3.5">
        <div className="min-w-0 flex-1"><h2 className="font-bold truncate">{item.nome}</h2><p className="text-xs text-paper/60">{tamanhoLegivel(item.tamanho)}</p></div>
        <a href={enderecoDoArquivo(item.id, "?baixar")} className="inline-flex items-center gap-2 rounded-full bg-yellow text-yellow-ink text-sm font-extrabold px-4 py-2"><Download className="w-4 h-4" aria-hidden="true" />Baixar</a>
        <button type="button" aria-label="Fechar" onClick={fechar} className="w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center"><X className="w-5 h-5" /></button>
      </header>
      <div key={item.id} className="relative flex-1 min-h-0 flex items-center justify-center px-4 pb-5">
        {tipo === "imagem" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={item.nome} className="max-w-full max-h-full object-contain rounded-lg" />
        ) : tipo === "video" ? <video src={url} controls className="max-w-full max-h-full rounded-lg" />
          : tipo === "audio" ? <audio src={url} controls className="w-[min(520px,100%)]" />
          : tipo === "pdf" ? <iframe src={url} title={item.nome} className="w-full h-full rounded-lg bg-white" />
          : tipo === "texto" ? <Texto url={url} />
          : (
            <div className="text-center max-w-sm">
              <div className="inline-flex bg-paper rounded-2xl p-6 mb-4"><Desenho item={item} grande /></div>
              <p className="font-bold">Este tipo de arquivo não abre no navegador.</p>
              <p className="text-sm text-paper/70 mt-1">Baixe para abrir no seu computador ou celular.</p>
            </div>
          )}
        {anterior && <button type="button" aria-label="Arquivo anterior" onClick={anterior} className={`${seta} left-4`}><ChevronLeft className="w-5 h-5" /></button>}
        {proximo && <button type="button" aria-label="Próximo arquivo" onClick={proximo} className={`${seta} right-4`}><ChevronRight className="w-5 h-5" /></button>}
      </div>
    </dialog>
  );
}
