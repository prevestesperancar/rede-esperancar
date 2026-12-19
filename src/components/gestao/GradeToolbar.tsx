"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { montarSvgGrade, type AulaGrade } from "@/lib/grade-imagem";
import { CONTROLE_SELECT } from "@/components/gestao/controles";

type Opcao = { id: string; rotulo: string; titulo: string; aulas: AulaGrade[] };

// Seletor de turma + botão "Baixar grade" (gera JPG com a grade da turma selecionada).
export function GradeToolbar({ opcoes, selecionadaId }: { opcoes: Opcao[]; selecionadaId: string }) {
  const router = useRouter();
  const [baixando, setBaixando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const atual = opcoes.find((o) => o.id === selecionadaId) ?? opcoes[0];

  async function baixar() {
    if (!atual || atual.aulas.length === 0) return;
    setErro(null);
    setBaixando(true);
    try {
      const { svg, largura, altura } = montarSvgGrade(atual.titulo, atual.aulas);
      const escala = 2;
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
      const img = new Image();
      await new Promise<void>((ok, falha) => {
        img.onload = () => ok();
        img.onerror = () => falha(new Error("Não foi possível gerar a imagem."));
        img.src = url;
      });
      if (!img.naturalWidth || !img.naturalHeight) throw new Error("A grade está vazia.");
      const canvas = document.createElement("canvas");
      canvas.width = largura * escala;
      canvas.height = altura * escala;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Navegador sem suporte ao gerador de imagem.");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.95));
      if (!blob || blob.size < 2000) throw new Error("Imagem gerada vazia. Tente de novo.");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `grade-${atual.rotulo.replace(/[^\w]+/g, "-").toLowerCase()}.jpg`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível baixar.");
    } finally {
      setBaixando(false);
    }
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <select
        value={atual?.id}
        onChange={(e) => router.replace(`?turma=${e.target.value}`, { scroll: false })}
        className={CONTROLE_SELECT}
      >
        {opcoes.map((o) => (
          <option key={o.id} value={o.id}>
            {o.rotulo}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={baixar}
        disabled={baixando || !atual || atual.aulas.length === 0}
        className="h-10 inline-flex items-center px-4 rounded-full bg-ink text-paper text-sm font-bold disabled:opacity-40"
      >
        {baixando ? "Gerando…" : "Baixar grade"}
      </button>
      {erro && <span className="text-xs font-semibold text-terracotta">{erro}</span>}
    </div>
  );
}
