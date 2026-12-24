"use client";

import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { nomesDosArquivos } from "@/lib/certificados";
import { montarZip } from "@/lib/zip";
import { SECUNDARIO } from "./estilos";

// Baixa um PDF por pessoa, cada um com o nome dela, dentro de uma pasta .zip.
export function BaixarLote({ lote, total }: { lote: string; total: number }) {
  const [montando, setMontando] = useState(false);
  const [erro, setErro] = useState(false);
  const url = `/api/certificados?lote=${lote}`;
  if (total === 1) return <a href={url} download className={SECUNDARIO}><Download className="w-4 h-4" aria-hidden="true" />Baixar</a>;

  async function baixar() {
    setMontando(true);
    setErro(false);
    try {
      const [{ PDFDocument }, rn, rp] = await Promise.all([import("pdf-lib"), fetch(`${url}&nomes=1`), fetch(url)]);
      if (!rn.ok || !rp.ok) throw new Error("resposta");
      const nomes = (await rn.json()) as string[];
      const junto = await PDFDocument.load(await rp.arrayBuffer());
      if (junto.getPageCount() !== nomes.length) throw new Error("páginas");
      const arquivos = nomesDosArquivos(nomes);
      const partes = [];
      for (const [i, caminho] of arquivos.entries()) {
        const um = await PDFDocument.create();
        um.addPage((await um.copyPages(junto, [i]))[0]);
        um.setTitle(caminho.replace(/\.pdf$/, ""));
        partes.push({ caminho, dados: (await um.save()) as Uint8Array<ArrayBuffer> });
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(montarZip(partes));
      a.download = "Certificados.zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    } catch {
      setErro(true);
    } finally {
      setMontando(false);
    }
  }

  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {erro && <span role="alert" className="text-sm font-semibold text-terracotta">Não deu certo. Tente de novo.</span>}
      <a href={url} download className="text-sm font-bold underline">Um PDF só, para imprimir</a>
      <button type="button" disabled={montando} onClick={(e) => { e.preventDefault(); baixar(); }} className={SECUNDARIO}>
        {montando ? <LoaderCircle className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Download className="w-4 h-4" aria-hidden="true" />}
        {montando ? "Preparando…" : "Baixar um por pessoa"}
      </button>
    </span>
  );
}
