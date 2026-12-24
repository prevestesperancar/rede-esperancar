"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eraser, ImagePlus, PenLine } from "lucide-react";
import { CAMPO, CARTAO, PRIMARIO, ROTULO, SECUNDARIO, lerErro } from "./estilos";

// Tira o fundo (papel, sombra) e as sobras em volta: fica só o traço, em PNG transparente.
function recortar(origem: CanvasImageSource, w: number, h: number): string | null {
  const escala = Math.min(1, 1400 / Math.max(w, h));
  const L = Math.max(1, Math.round(w * escala)), A = Math.max(1, Math.round(h * escala));
  const nova = (lw: number, la: number) => {
    const c = document.createElement("canvas");
    c.width = lw;
    c.height = la;
    return c;
  };
  const c = nova(L, A), x = c.getContext("2d", { willReadFrequently: true })!;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, L, A);
  x.drawImage(origem, 0, 0, L, A);
  // Uma cópia bem borrada diz como é o papel em cada ponto, mesmo com sombra na foto.
  const mini = nova(Math.max(1, Math.round(L / 60)), Math.max(1, Math.round(A / 60)));
  const mx = mini.getContext("2d")!;
  mx.imageSmoothingQuality = "high";
  mx.drawImage(c, 0, 0, mini.width, mini.height);
  const f = nova(L, A), fx = f.getContext("2d", { willReadFrequently: true })!;
  fx.imageSmoothingQuality = "high";
  fx.drawImage(mini, 0, 0, L, A);
  const img = x.getImageData(0, 0, L, A), fundo = fx.getImageData(0, 0, L, A).data, d = img.data;
  const luz = (v: Uint8ClampedArray, i: number) => v[i] * 0.3 + v[i + 1] * 0.59 + v[i + 2] * 0.11;
  let x0 = L, y0 = A, x1 = -1, y1 = -1;
  for (let i = 0; i < d.length; i += 4) {
    const a = Math.max(0, Math.min(1, (luz(fundo, i) - luz(d, i) - 28) / 60));
    d[i + 3] = Math.round(a * 255);
    if (a > 0.5) {
      const px = (i / 4) % L, py = Math.floor(i / 4 / L);
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (py < y0) y0 = py;
      if (py > y1) y1 = py;
    }
  }
  if (x1 - x0 < 20 || y1 - y0 < 5) return null;
  x.putImageData(img, 0, 0);
  x0 = Math.max(0, x0 - 6);
  y0 = Math.max(0, y0 - 6);
  const lw = Math.min(L, x1 + 7) - x0, la = Math.min(A, y1 + 7) - y0;
  const s = Math.min(1, 900 / lw, 400 / la);
  const fim = nova(Math.round(lw * s), Math.round(la * s));
  fim.getContext("2d")!.drawImage(c, x0, y0, lw, la, 0, 0, fim.width, fim.height);
  return fim.toDataURL("image/png");
}

function Quadro({ pronto }: { pronto: (png: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const riscando = useRef(false);
  const ponto = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 1200, ((e.clientY - r.top) / r.height) * 400] as const;
  };
  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={ref}
        width={1200}
        height={400}
        aria-label="Espaço para desenhar a assinatura"
        className="w-full max-w-[600px] aspect-[3/1] rounded-xl border border-border-strong bg-white touch-none cursor-crosshair"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          riscando.current = true;
          const x = ref.current!.getContext("2d")!;
          Object.assign(x, { lineWidth: 6, lineCap: "round", lineJoin: "round", strokeStyle: "#14161f" });
          x.beginPath();
          x.moveTo(...ponto(e));
        }}
        onPointerMove={(e) => {
          if (!riscando.current) return;
          const x = ref.current!.getContext("2d")!;
          x.lineTo(...ponto(e));
          x.stroke();
        }}
        onPointerUp={() => {
          riscando.current = false;
          pronto(recortar(ref.current!, 1200, 400));
        }}
      />
      <button type="button" className={`${SECUNDARIO} self-start`} onClick={() => { ref.current!.getContext("2d")!.clearRect(0, 0, 1200, 400); pronto(null); }}>
        <Eraser className="w-4 h-4" aria-hidden="true" />Apagar e refazer
      </button>
    </div>
  );
}

export function AssinaturaCoordenacao({ atual, sugestao }: { atual: { id: string; nome: string; cargo: string } | null; sugestao: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(!atual);
  const [modo, setModo] = useState<"foto" | "desenho">("foto");
  const [nome, setNome] = useState(atual?.nome ?? sugestao);
  const [cargo, setCargo] = useState(atual?.cargo ?? "Coordenação");
  const [imagem, setImagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function escolher(arquivo: File) {
    setErro(null);
    try {
      const b = await createImageBitmap(arquivo);
      const png = recortar(b, b.width, b.height);
      b.close();
      setImagem(png);
      if (!png) setErro("Não encontrei a assinatura nessa imagem. Use caneta escura em papel branco, com boa luz.");
    } catch {
      setErro("Não foi possível abrir essa imagem. Use JPG ou PNG.");
    }
  }

  async function salvar() {
    setSalvando(true);
    setErro(null);
    try {
      const r = await fetch("/api/certificados/assinatura", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nome, cargo, imagem }) });
      if (!r.ok) return setErro(await lerErro(r));
      setAberto(false);
      router.refresh();
    } catch {
      setErro("Não foi possível salvar: confira a internet e tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  const aba = (m: typeof modo, rotulo: string) => (
    <button type="button" aria-pressed={modo === m} onClick={() => { setModo(m); setImagem(null); setErro(null); }} className={`rounded-full px-4 py-2 text-sm font-bold ${modo === m ? "bg-ink text-paper" : "border border-border-strong"}`}>{rotulo}</button>
  );

  return (
    <section className={CARTAO}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold">Assinatura da coordenação</h2>
          <p className="text-sm text-ink-soft">{atual ? `${atual.nome} · ${atual.cargo}` : "Sem ela, o certificado sai com a linha em branco, para assinar à mão."}</p>
        </div>
        {atual && !aberto && (
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/certificados/assinatura?v=${atual.id}`} alt={`Assinatura de ${atual.nome}`} className="h-14 max-w-[200px] object-contain" />
            <button type="button" className={SECUNDARIO} onClick={() => setAberto(true)}><PenLine className="w-4 h-4" aria-hidden="true" />Trocar</button>
          </div>
        )}
      </div>
      {aberto && (
        <div className="mt-4 flex flex-col gap-4">
          <div className="grid sm:grid-cols-2 gap-4 max-w-[600px]">
            <label className={ROTULO}>Nome de quem assina<input value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} className={CAMPO} /></label>
            <label className={ROTULO}>Cargo<input value={cargo} maxLength={80} onChange={(e) => setCargo(e.target.value)} className={CAMPO} /></label>
          </div>
          <div className="flex flex-wrap gap-2">{aba("foto", "Enviar foto")}{aba("desenho", "Desenhar aqui")}</div>
          {modo === "desenho" ? (
            <Quadro pronto={setImagem} />
          ) : (
            <div className="flex flex-col gap-2 items-start">
              <label className={`${SECUNDARIO} cursor-pointer focus-within:border-ink`}>
                <ImagePlus className="w-4 h-4" aria-hidden="true" />{imagem ? "Escolher outra foto" : "Escolher foto da assinatura"}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const a = e.target.files?.[0]; e.target.value = ""; if (a) escolher(a); }} />
              </label>
              <p className="text-sm text-ink-soft">Assine com caneta escura em papel branco e fotografe de perto. O fundo sai sozinho.</p>
            </div>
          )}
          {imagem && modo === "foto" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imagem} alt="Como a assinatura vai ficar" className="h-24 max-w-full object-contain self-start rounded-xl border border-border bg-paper p-3" />
          )}
          {erro && <p role="alert" className="text-sm font-semibold text-terracotta">{erro}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={PRIMARIO} disabled={salvando || (!imagem && !atual)} onClick={salvar}>{salvando ? "Salvando…" : "Salvar assinatura"}</button>
            {atual && <button type="button" className={SECUNDARIO} onClick={() => setAberto(false)}>Cancelar</button>}
          </div>
        </div>
      )}
    </section>
  );
}
