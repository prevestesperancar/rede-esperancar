"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Passo = "inicio" | "sala" | "selfie" | "conferir" | "enviando" | "pronto";
const LADO = 1000;
const BOTAO = "w-full rounded-full bg-yellow text-yellow-ink font-extrabold py-3.5 disabled:opacity-50";
const CLARO = "w-full rounded-full border border-border-strong font-bold text-ink-soft py-3";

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

export function Camera({ fim }: { fim: string }) {
  const router = useRouter();
  const [passo, setPasso] = useState<Passo>("inicio");
  const [erro, setErro] = useState("");
  const [abrindo, setAbrindo] = useState(false);
  const [fotos, setFotos] = useState<{ sala?: { blob: Blob; url: string }; selfie?: { blob: Blob; url: string } }>({});
  const video = useRef<HTMLVideoElement>(null);
  const fluxo = useRef<MediaStream | null>(null);

  const desligar = useCallback(() => {
    fluxo.current?.getTracks().forEach((t) => t.stop());
    fluxo.current = null;
  }, []);
  useEffect(() => desligar, [desligar]);

  async function abrir(qual: "sala" | "selfie") {
    setErro("");
    setAbrindo(true);
    desligar();
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error();
      fluxo.current = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: qual === "sala" ? "environment" : "user" }, width: { ideal: 1280 }, height: { ideal: 960 } } });
      setPasso(qual);
      const v = video.current!;
      v.srcObject = fluxo.current;
      await v.play();
    } catch (e) {
      desligar();
      setPasso(fotos.sala ? "conferir" : "inicio");
      setErro(motivoDaCamera(e));
    } finally {
      setAbrindo(false);
    }
  }

  async function tirar(qual: "sala" | "selfie") {
    const v = video.current;
    if (!v?.videoWidth) return;
    const escala = Math.min(1, LADO / Math.max(v.videoWidth, v.videoHeight));
    const tela = document.createElement("canvas");
    tela.width = Math.round(v.videoWidth * escala);
    tela.height = Math.round(v.videoHeight * escala);
    tela.getContext("2d")!.drawImage(v, 0, 0, tela.width, tela.height);
    const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", 0.75));
    if (!blob) return setErro("Não foi possível tirar a foto. Tente de novo.");
    const nova = { ...fotos, [qual]: { blob, url: URL.createObjectURL(blob) } };
    setFotos(nova);
    if (!nova.selfie) return abrir("selfie");
    desligar();
    setPasso("conferir");
  }

  async function enviar() {
    if (!fotos.sala || !fotos.selfie) return;
    setErro("");
    setPasso("enviando");
    try {
      const p = await pedir({ etapa: "preparar" });
      const mandar = async (url: string, corpo: Blob) => {
        const r = await fetch(url, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: corpo });
        if (!r.ok) throw new Error("O envio falhou. Tente de novo.");
      };
      await Promise.all([mandar(p.urlSala, fotos.sala.blob), mandar(p.urlSelfie, fotos.selfie.blob)]);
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
          <p className="text-sm text-ink-soft mb-4">São duas fotos: primeiro a sala, com a câmera de trás, e logo depois uma selfie. Aberta até {fim}.</p>
          <button type="button" disabled={abrindo} onClick={() => abrir("sala")} className={BOTAO}>{abrindo ? "Abrindo a câmera…" : "Abrir a câmera"}</button>
        </>
      )}
      <div className={filmando ? "" : "hidden"}>
        <p className="font-extrabold mb-2">{passo === "sala" ? "1 de 2: a sala" : "2 de 2: sua selfie"}</p>
        <div className="rounded-[18px] overflow-hidden bg-ink aspect-[3/4] mb-3"><video ref={video} playsInline muted className={`w-full h-full object-cover ${passo === "selfie" ? "-scale-x-100" : ""}`} /></div>
        <button type="button" disabled={abrindo} onClick={() => tirar(passo === "selfie" ? "selfie" : "sala")} className={BOTAO}>{abrindo ? "Abrindo a câmera…" : "Tirar foto"}</button>
      </div>
      {(passo === "conferir" || passo === "enviando") && (
        <>
          <div className="grid grid-cols-2 gap-3 mb-4">
            {(["sala", "selfie"] as const).map((q) => (
              <figure key={q}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {fotos[q] && <img src={fotos[q].url} alt={q === "sala" ? "Foto da sala" : "Sua selfie"} className="w-full aspect-[3/4] object-cover rounded-2xl" />}
                <button type="button" disabled={passo === "enviando"} onClick={() => abrir(q)} className="w-full text-sm font-bold text-terracotta py-2 disabled:opacity-40">{fotos[q] ? "Tirar outra" : "Tirar selfie"}</button>
              </figure>
            ))}
          </div>
          <button type="button" disabled={passo === "enviando" || !fotos.selfie} onClick={enviar} className={BOTAO}>{passo === "enviando" ? "Enviando…" : "Registrar presença"}</button>
        </>
      )}
      {passo === "pronto" && <p role="status" className="font-extrabold text-teal text-center py-4">Presença registrada. Boa aula!</p>}
      {filmando && <button type="button" onClick={() => { desligar(); setPasso(fotos.sala ? "conferir" : "inicio"); }} className={`${CLARO} mt-2.5`}>Cancelar</button>}
      <p role="alert" className="text-sm font-bold text-terracotta mt-3">{erro}</p>
    </div>
  );
}
