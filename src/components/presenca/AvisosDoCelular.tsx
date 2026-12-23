"use client";

import { useEffect, useState } from "react";
import { Bell, Share } from "lucide-react";
import { salvarAparelho } from "@/actions/presenca";

const emBytes = (t: string) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const emTexto = (b: ArrayBuffer | null) => (b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "");

async function ligar(chave: string) {
  const registro = await navigator.serviceWorker.register("/aviso-presenca.js", { scope: "/", updateViaCache: "none" });
  await navigator.serviceWorker.ready;
  let a = await registro.pushManager.getSubscription();
  if (a && emTexto(a.options.applicationServerKey) !== chave) {
    await a.unsubscribe();
    a = null;
  }
  a ??= await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: emBytes(chave) });
  return salvarAparelho({ endpoint: a.endpoint, p256dh: emTexto(a.getKey("p256dh")), auth: emTexto(a.getKey("auth")) });
}

type Estado = "nada" | "pedir" | "iphone" | "bloqueado";

export function AvisosDoCelular({ chave }: { chave: string }) {
  const [estado, setEstado] = useState<Estado>("nada");
  const [recado, setRecado] = useState("");
  const [indo, setIndo] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      const temAviso = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!temAviso) {
        if (/iPhone|iPad/.test(navigator.userAgent)) setEstado("iphone");
        return;
      }
      if (Notification.permission === "granted") ligar(chave).catch(() => {});
      else setEstado(Notification.permission === "denied" ? "bloqueado" : "pedir");
    }, 0);
    return () => clearTimeout(t);
  }, [chave]);

  async function pedir() {
    setIndo(true);
    try {
      const resposta = await Notification.requestPermission();
      if (resposta !== "granted") return setEstado(resposta === "denied" ? "bloqueado" : "pedir");
      const r = await ligar(chave);
      setRecado(r.mensagem);
      if (r.ok) setEstado("nada");
    } catch {
      setRecado("Não foi possível ligar os avisos neste aparelho.");
    } finally {
      setIndo(false);
    }
  }

  if (estado === "nada") return recado ? <p role="status" className="text-sm font-bold text-teal mb-5">{recado}</p> : null;
  return (
    <div className="bg-surface border border-border rounded-[18px] p-4 mb-5 text-sm">
      {estado === "pedir" && (
        <>
          <p className="font-extrabold mb-1">Receba um aviso na hora da presença</p>
          <p className="text-ink-soft mb-3">A presença fica aberta por 20 minutos. O aviso chega mesmo com o site fechado.</p>
          <button type="button" disabled={indo} onClick={pedir} className="inline-flex items-center gap-2 rounded-full bg-ink text-paper font-extrabold px-5 py-2.5 disabled:opacity-50"><Bell className="w-4 h-4" aria-hidden="true" />{indo ? "Ligando…" : "Ligar avisos"}</button>
        </>
      )}
      {estado === "iphone" && (
        <>
          <p className="font-extrabold mb-1">Para receber avisos no iPhone</p>
          <p className="text-ink-soft">No Safari, toque em <Share className="inline w-4 h-4" aria-hidden="true" /> Compartilhar, depois em “Adicionar à Tela de Início”. Abra pelo novo ícone e ligue os avisos.</p>
        </>
      )}
      {estado === "bloqueado" && <p className="text-ink-soft">Os avisos estão bloqueados neste aparelho. Para ligar, libere as notificações deste site nas configurações do navegador.</p>}
      {recado && <p role="status" className="font-bold text-terracotta mt-2">{recado}</p>}
    </div>
  );
}
