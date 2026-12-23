"use client";

import { useEffect, useRef, useState } from "react";
import { emHora, emMinutos } from "@/lib/conflitos-grade";

export type ItemMovel = { id: string; titulo: string; pessoa: string | null; diaSemana: string; horaInicio: string; horaFim: string };
export type RespostaMudanca = { ok: boolean; mensagem: string; conflitos: string[] };
export type AcaoMover = (dados: {
  id: string;
  de: { diaSemana: string; horaInicio: string };
  diaSemana: string;
  horaInicio: string;
  confirmar: boolean;
}) => Promise<RespostaMudanca>;
type Mudanca = { item: ItemMovel; dia: string; inicio: string };

const CAMPO = "rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm font-normal outline-none focus:border-ink";
export const duracao = (i: { horaInicio: string; horaFim: string }) => emMinutos(i.horaFim) - emMinutos(i.horaInicio);

// Janela de confirmação usada pela grade de aulas e pelo quadro de monitorias:
// confere conflitos no servidor e só grava depois de confirmar.
export function useMudarHorario(acao: AcaoMover, dias: string[]) {
  const consulta = useRef(0);
  const janela = useRef<HTMLDialogElement>(null);
  const [mudanca, setMudanca] = useState<Mudanca | null>(null);
  const [conferencia, setConferencia] = useState<RespostaMudanca | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const aberta = mudanca !== null;
  useEffect(() => {
    if (aberta) janela.current?.showModal();
  }, [aberta]);

  const igual = (m: Mudanca) => m.dia === m.item.diaSemana && m.inicio === m.item.horaInicio;

  async function chamar(m: Mudanca, confirmar: boolean): Promise<RespostaMudanca> {
    try {
      return await acao({
        id: m.item.id,
        de: { diaSemana: m.item.diaSemana, horaInicio: m.item.horaInicio },
        diaSemana: m.dia,
        horaInicio: m.inicio,
        confirmar,
      });
    } catch {
      return { ok: false, mensagem: "Não foi possível concluir. Verifique a conexão e tente de novo.", conflitos: [] };
    }
  }

  async function propor(m: Mudanca) {
    const vez = ++consulta.current;
    setMudanca(m);
    setConferencia(null);
    setAviso(null);
    if (igual(m)) return;
    const resposta = await chamar(m, false);
    if (vez === consulta.current) setConferencia(resposta);
  }

  function fechar() {
    consulta.current++;
    janela.current?.close();
    setMudanca(null);
    setConferencia(null);
  }

  async function confirmar() {
    if (!mudanca) return;
    setSalvando(true);
    const resposta = await chamar(mudanca, true);
    setSalvando(false);
    if (!resposta.ok) return setConferencia(resposta);
    fechar();
    setAviso(resposta.mensagem);
  }

  const mudou = mudanca && !igual(mudanca);

  const elementos = (
    <>
      <p role="status" className={aviso ? "text-sm font-bold text-teal bg-teal/10 rounded-xl px-4 py-2.5 mb-3" : "sr-only"}>
        {aviso}
      </p>
      {mudanca && (
        <dialog
          ref={janela}
          aria-labelledby="titulo-mudar-horario"
          onCancel={(e) => {
            e.preventDefault();
            if (!salvando) fechar();
          }}
          className="m-auto w-[min(440px,calc(100vw-2rem))] rounded-[18px] bg-surface text-ink p-6 backdrop:bg-ink/50"
        >
          <h3 id="titulo-mudar-horario" className="font-display text-xl mb-1">Mudar {mudanca.item.titulo}</h3>
          <p className="text-sm text-ink-soft mb-4">
            Hoje: {mudanca.item.diaSemana}, {mudanca.item.horaInicio} às {mudanca.item.horaFim}
            {mudanca.item.pessoa ? `, com ${mudanca.item.pessoa}` : ""}.
          </p>
          <div className="flex flex-wrap gap-3 mb-4">
            <label className="text-sm font-bold flex flex-col gap-1.5 flex-1 min-w-[150px]">
              Novo dia
              <select value={mudanca.dia} disabled={salvando} onChange={(e) => propor({ ...mudanca, dia: e.target.value })} className={CAMPO}>
                {dias.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-bold flex flex-col gap-1.5">
              Novo início
              <input type="time" value={mudanca.inicio} disabled={salvando} onChange={(e) => propor({ ...mudanca, inicio: e.target.value })} className={CAMPO} />
            </label>
          </div>
          <div role="status" className="text-sm font-semibold min-h-[44px] mb-4">
            {!mudou ? (
              <span className="text-ink-soft">Escolha outro dia ou horário.</span>
            ) : !conferencia ? (
              <span className="text-ink-soft">Conferindo conflitos…</span>
            ) : conferencia.ok ? (
              <span className="text-teal">
                {conferencia.mensagem} Vai para {mudanca.dia}, {mudanca.inicio} às {emHora(emMinutos(mudanca.inicio) + duracao(mudanca.item))}.
              </span>
            ) : (
              <div className="text-terracotta">
                {conferencia.mensagem}
                <ul className="list-disc pl-5 mt-1">
                  {conferencia.conflitos.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={confirmar}
              disabled={!mudou || !conferencia?.ok || salvando}
              className="font-extrabold text-sm px-5 py-2.5 rounded-full bg-yellow text-yellow-ink disabled:opacity-40"
            >
              {salvando ? "Salvando…" : "Confirmar mudança"}
            </button>
            <button type="button" onClick={fechar} disabled={salvando} className="font-bold text-sm px-5 py-2.5 rounded-full border border-border-strong text-ink-soft">
              Cancelar
            </button>
          </div>
        </dialog>
      )}
    </>
  );

  return { propor, elementos };
}
