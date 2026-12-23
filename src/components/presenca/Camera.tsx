"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Passo = "inicio" | "sala" | "selfie" | "conferir" | "enviando" | "pronto";
type Foto = { blob: Blob; url: string };
// A foto final fica em pé, com a selfie no canto de cima.
const LARGURA = 960;
const ALTURA = 1280;
const BOTAO = "w-full rounded-full bg-yellow text-yellow-ink font-extrabold py-3.5 disabled:opacity-50";
const CLARO = "w-full rounded-full border border-border-strong font-bold text-ink-soft py-3 disabled:opacity-40";
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function pedir(corpo: object) {
  const r = await fetch("/api/aluno/presenca", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro ?? "Não foi possível registrar. Tente de novo.");
  return d;
}

function motivoDaCamera(e: unknown) {
  const nome = (e as { name?: string })?.name;
  if (nome === "NotAllowedError") return "O acesso à câmera está bloqueado. Libere a câmera para este site nas configurações do navegador e tente de novo.";
  if (nome === "NotFoundError") return "Não encontramos uma câmera neste aparelho.";
  if (nome === "NotReadableError") return "A câmera está sendo usada por outro aplicativo. Feche-o e tente de novo.";
  return "Não foi possível abrir a câmera. Tente pelo Chrome ou pelo Safari.";
}

// Copia o quadro atual do vídeo, cortado em 3 por 4 como aparece na tela.
function quadro(v: HTMLVideoElement, largura: number, altura: number) {
  const tela = document.createElement("canvas");
  tela.width = largura;
  tela.height = altura;
  const escala = Math.max(largura / v.videoWidth, altura / v.videoHeight);
  const [w, h] = [v.videoWidth * escala, v.videoHeight * escala];
  tela.getContext("2d")!.drawImage(v, (largura - w) / 2, (altura - h) / 2, w, h);
  return tela;
}

function juntar(sala: HTMLCanvasElement, selfie: HTMLCanvasElement) {
  const x = sala.getContext("2d")!;
  const [px, py, w, h, raio, borda] = [36, 36, selfie.width, selfie.height, 36, 6];
  const caixa = (folga: number) => {
    x.beginPath();
    const lados = [px - folga, py - folga, w + 2 * folga, h + 2 * folga] as const;
    if (x.roundRect) x.roundRect(...lados, raio + folga);
    else x.rect(...lados);
  };
  x.save();
  x.fillStyle = "#14161f";
  caixa(borda);
  x.fill();
  caixa(0);
  x.clip();
  x.drawImage(selfie, px, py);
  x.restore();
  return new Promise<Blob | null>((ok) => sala.toBlob(ok, "image/jpeg", 0.8));
}

export function Camera({ periodo, fim }: { periodo: string; fim: string }) {
  const router = useRouter();
  const [passo, setPasso] = useState<Passo>("inicio");
  const [erro, setErro] = useState("");
  const [ocupada, setOcupada] = useState(false);
  const [contagem, setContagem] = useState(0);
  const [foto, setFoto] = useState<Foto | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const fluxo = useRef<MediaStream | null>(null);
  // Muda a cada cancelamento: uma captura antiga em andamento percebe e para.
  const vez = useRef(0);

  const desligar = useCallback(() => {
    vez.current++;
    fluxo.current?.getTracks().forEach((t) => t.stop());
    fluxo.current = null;
  }, []);
  useEffect(() => desligar, [desligar]);

  async function abrir(qual: "sala" | "selfie") {
    desligar();
    const minha = vez.current;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error();
    const novo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: qual === "sala" ? "environment" : "user" }, width: { ideal: 1280 }, height: { ideal: 960 } } });
    if (minha !== vez.current) {
      novo.getTracks().forEach((t) => t.stop());
      return null;
    }
    fluxo.current = novo;
    setPasso(qual);
    const v = video.current!;
    v.srcObject = novo;
    await v.play();
    return minha;
  }

  function falhar(e: unknown) {
    desligar();
    setContagem(0);
    setPasso(foto ? "conferir" : "inicio");
    setErro(motivoDaCamera(e));
  }

  async function comecar() {
    setErro("");
    setOcupada(true);
    try {
      await abrir("sala");
    } catch (e) {
      falhar(e);
    } finally {
      setOcupada(false);
    }
  }

  // Um toque só: guarda a sala, vira a câmera, conta até 3 e tira a selfie.
  async function tirar() {
    const v = video.current;
    if (!v?.videoWidth) return;
    setOcupada(true);
    try {
      const sala = quadro(v, LARGURA, ALTURA);
      const minha = await abrir("selfie");
      if (minha === null) return;
      for (let n = 3; n > 0; n--) {
        setContagem(n);
        await esperar(1000);
        if (minha !== vez.current) return;
      }
      setContagem(0);
      const blob = await juntar(sala, quadro(v, 300, 400));
      if (!blob) throw new Error();
      if (foto) URL.revokeObjectURL(foto.url);
      setFoto({ blob, url: URL.createObjectURL(blob) });
      desligar();
      setPasso("conferir");
    } catch (e) {
      falhar(e);
    } finally {
      setOcupada(false);
    }
  }

  function cancelar() {
    desligar();
    setContagem(0);
    setPasso(foto ? "conferir" : "inicio");
  }

  async function enviar() {
    if (!foto) return;
    setErro("");
    setPasso("enviando");
    try {
      const p = await pedir({ etapa: "preparar" });
      const r = await fetch(p.url, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: foto.blob });
      if (!r.ok) throw new Error("O envio falhou. Tente de novo.");
      await pedir({ etapa: "concluir", bilhete: p.bilhete });
      setPasso("pronto");
      router.refresh();
    } catch (e) {
      setErro(e instanceof TypeError ? "A internet caiu. Tente de novo." : (e as Error).message);
      setPasso("conferir");
    }
  }

  const filmando = passo === "sala" || passo === "selfie";
  return (
    <div>
      {passo === "inicio" && (
        <>
          <p className="text-sm text-ink-soft mb-4">Aponte para a sala e toque uma vez. A câmera vira sozinha, conta até 3 e tira sua selfie. As duas saem na mesma foto. A presença da {periodo} fica aberta até {fim}.</p>
          <button type="button" disabled={ocupada} onClick={comecar} className={BOTAO}>{ocupada ? "Abrindo a câmera…" : "Abrir a câmera"}</button>
        </>
      )}
      <div className={filmando ? "" : "hidden"}>
        <p className="font-extrabold mb-2" role="status">{passo === "sala" ? "Aponte para a sala" : "Agora sua selfie"}</p>
        <div className="relative rounded-[18px] overflow-hidden bg-ink aspect-[3/4] max-h-[60vh] mx-auto mb-3">
          <video ref={video} playsInline muted className={`w-full h-full object-cover ${passo === "selfie" ? "-scale-x-100" : ""}`} />
          {contagem > 0 && <span className="absolute inset-0 flex items-center justify-center font-display text-8xl text-white [text-shadow:0_2px_16px_rgba(0,0,0,.6)]">{contagem}</span>}
        </div>
        {passo === "sala" && <button type="button" disabled={ocupada} onClick={tirar} className={BOTAO}>{ocupada ? "Virando a câmera…" : "Tirar foto"}</button>}
        <button type="button" onClick={cancelar} className={`${CLARO} mt-2.5`}>Cancelar</button>
      </div>
      {(passo === "conferir" || passo === "enviando") && foto && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={foto.url} alt="Sua foto da presença, com a sala e a selfie" className="block max-h-[60vh] mx-auto aspect-[3/4] rounded-[18px] mb-4" />
          <button type="button" disabled={passo === "enviando"} onClick={enviar} className={BOTAO}>{passo === "enviando" ? "Enviando…" : "Registrar presença"}</button>
          <button type="button" disabled={passo === "enviando" || ocupada} onClick={comecar} className={`${CLARO} mt-2.5`}>Tirar outra</button>
        </>
      )}
      {passo === "pronto" && <p role="status" className="font-extrabold text-teal text-center py-4">Presença registrada. Boa aula!</p>}
      <p role="alert" className="text-sm font-bold text-terracotta mt-3">{erro}</p>
    </div>
  );
}
