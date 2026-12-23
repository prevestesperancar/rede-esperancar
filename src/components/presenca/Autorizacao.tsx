"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { autorizarFoto } from "@/actions/presenca";

function useAutorizar() {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [indo, comecar] = useTransition();
  const enviar = (textoId: string, aceitar: boolean) =>
    comecar(async () => {
      const r = await autorizarFoto(textoId, aceitar).catch(() => ({ ok: false, mensagem: "Sem conexão. Tente de novo." }));
      setErro(r.ok ? "" : r.mensagem);
      if (r.ok) router.refresh();
    });
  return { erro, indo, enviar };
}

export function PedirAutorizacao({ texto }: { texto: { id: string; texto: string } }) {
  const [li, setLi] = useState(false);
  const { erro, indo, enviar } = useAutorizar();
  return (
    <div>
      <div tabIndex={0} aria-label="Texto de autorização" className="max-h-[45vh] overflow-y-auto whitespace-pre-wrap break-words rounded-[18px] bg-surface border border-border p-4 text-sm mb-4">{texto.texto}</div>
      <label className="flex items-start gap-3 text-sm font-bold mb-4"><input type="checkbox" checked={li} onChange={(e) => setLi(e.target.checked)} className="w-5 h-5 mt-0.5 accent-[var(--yellow)]" />Li o texto acima e autorizo.</label>
      <button type="button" disabled={!li || indo} onClick={() => enviar(texto.id, true)} className="w-full rounded-full bg-yellow text-yellow-ink font-extrabold py-3.5 disabled:opacity-50">{indo ? "Registrando…" : "Autorizar"}</button>
      <p className="text-sm text-ink-soft mt-4">Se não quiser autorizar, fale com a coordenação. Ela pode marcar sua presença sem foto.</p>
      <p role="alert" className="text-sm font-bold text-terracotta mt-2">{erro}</p>
    </div>
  );
}

export function RetirarAutorizacao({ texto }: { texto: { id: string; texto: string } }) {
  const [certeza, setCerteza] = useState(false);
  const { erro, indo, enviar } = useAutorizar();
  return (
    <details className="mt-8 text-sm">
      <summary className="font-bold text-ink-soft cursor-pointer">Minha autorização de fotos</summary>
      <div className="whitespace-pre-wrap break-words bg-surface border border-border rounded-2xl p-4 my-3">{texto.texto}</div>
      {certeza ? (
        <div className="flex gap-3 items-center"><button type="button" disabled={indo} onClick={() => enviar(texto.id, false)} className="font-bold text-terracotta">Sim, retirar</button><button type="button" onClick={() => setCerteza(false)} className="font-bold text-ink-soft">Cancelar</button></div>
      ) : <button type="button" onClick={() => setCerteza(true)} className="font-bold text-terracotta">Retirar autorização</button>}
      <p className="text-ink-soft mt-2">Ao retirar, você deixa de enviar fotos. Para apagar as que já foram enviadas, fale com a coordenação.</p>
      <p role="alert" className="font-bold text-terracotta mt-2">{erro}</p>
    </details>
  );
}
