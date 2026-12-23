"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { GripVertical } from "lucide-react";
import { moverAula } from "@/actions/gestao";
import { emHora, emMinutos } from "@/lib/conflitos-grade";
import { DIAS_GRADE } from "@/lib/horario-turma";

type Aula = { id: string; diaSemana: string; horaInicio: string; horaFim: string; disciplina: string; professor: string };
type Mudanca = { aula: Aula; dia: string; inicio: string };
type Conferencia = { ok: boolean; mensagem: string; conflitos: string[] };

const ALTURA_HORA = 96;
const CABECALHO = 36;
const PASSO = 15;
const CAMPO = "rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm font-normal outline-none focus:border-ink";

// "Maria Clara da Silva" -> "Maria Clara"
const primeiroESegundoNome = (nome: string) => nome.trim().split(/\s+/).slice(0, 2).join(" ");
const duracao = (a: Aula) => emMinutos(a.horaFim) - emMinutos(a.horaInicio);
const fimDe = (m: Mudanca) => (m.inicio ? emHora(emMinutos(m.inicio) + duracao(m.aula)) : "");

// Grade semanal: uma coluna por dia. Com `editavel`, os cards podem ser arrastados
// ou clicados para mudar de dia e horário; nada é salvo sem confirmação.
export function GradeSemanal({ aulas, editavel = false }: { aulas: Aula[]; editavel?: boolean }) {
  const colunas = useRef<Record<string, HTMLDivElement | null>>({});
  const inicioArraste = useRef<{ aula: Aula; x: number; y: number; pegou: number } | null>(null);
  const arrastou = useRef(false);
  const consulta = useRef(0);
  const janela = useRef<HTMLDialogElement>(null);
  const [arraste, setArraste] = useState<(Mudanca & { dx: number; dy: number }) | null>(null);
  const [mudanca, setMudanca] = useState<Mudanca | null>(null);
  const [conferencia, setConferencia] = useState<Conferencia | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const aberta = mudanca !== null;
  useEffect(() => {
    if (aberta) janela.current?.showModal();
  }, [aberta]);

  if (aulas.length === 0) {
    return <p className="text-sm text-ink-faint">Esta turma ainda não tem horários cadastrados.</p>;
  }

  const comAula = [...new Set(aulas.map((a) => a.diaSemana))];
  const conhecidos = DIAS_GRADE.filter((d) => editavel || comAula.includes(d));
  const dias = [...conhecidos, ...comAula.filter((d) => !DIAS_GRADE.includes(d))];
  // Na edição sobra uma hora livre antes e depois, para dar onde soltar.
  const folga = editavel ? 60 : 0;
  const inicio = Math.max(0, Math.floor(Math.min(...aulas.map((a) => emMinutos(a.horaInicio))) / 60) * 60 - folga);
  const fim = Math.min(1440, Math.ceil(Math.max(...aulas.map((a) => emMinutos(a.horaFim))) / 60) * 60 + folga);
  const total = ((fim - inicio) / 60) * ALTURA_HORA;
  const horas: number[] = [];
  for (let h = inicio; h <= fim; h += 60) horas.push(h);
  const topoDe = (hora: string) => ((emMinutos(hora) - inicio) / 60) * ALTURA_HORA + CABECALHO;
  const alturaDe = (a: Aula) => Math.max((duracao(a) / 60) * ALTURA_HORA - 4, 72);

  async function chamar(m: Mudanca, confirmar: boolean): Promise<Conferencia> {
    try {
      return await moverAula({
        aulaId: m.aula.id,
        de: { diaSemana: m.aula.diaSemana, horaInicio: m.aula.horaInicio },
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
    if (m.dia === m.aula.diaSemana && m.inicio === m.aula.horaInicio) return;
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

  function pegar(e: PointerEvent<HTMLButtonElement>, aula: Aula) {
    arrastou.current = false;
    // No toque, só a alça arrasta: o resto do card continua rolando a página.
    if (e.button !== 0 || (e.pointerType !== "mouse" && !(e.target as Element).closest("[data-alca]"))) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    inicioArraste.current = { aula, x: e.clientX, y: e.clientY, pegou: e.clientY - e.currentTarget.getBoundingClientRect().top };
  }

  function mover(e: PointerEvent) {
    const origem = inicioArraste.current;
    if (!origem) return;
    const dx = e.clientX - origem.x;
    const dy = e.clientY - origem.y;
    if (!arrastou.current && Math.hypot(dx, dy) < 6) return;
    arrastou.current = true;
    const { aula } = origem;
    const dia =
      dias.find((d) => {
        const r = colunas.current[d]?.getBoundingClientRect();
        return r && e.clientX >= r.left && e.clientX < r.right;
      }) ?? aula.diaSemana;
    const topoColuna = colunas.current[dia]?.getBoundingClientRect().top ?? 0;
    const diferenca = ((e.clientY - origem.pegou - topoColuna - topoDe(aula.horaInicio)) / ALTURA_HORA) * 60;
    // Anda de 15 em 15 minutos a partir do horário atual, então mudar só o dia mantém a hora.
    const novo = emMinutos(aula.horaInicio) + Math.round(diferenca / PASSO) * PASSO;
    const limitado = Math.max(inicio, Math.min(novo, fim - duracao(aula), 1439 - duracao(aula)));
    setArraste({ aula, dia, inicio: emHora(limitado), dx, dy });
  }

  function soltar() {
    inicioArraste.current = null;
    if (arraste && (arraste.dia !== arraste.aula.diaSemana || arraste.inicio !== arraste.aula.horaInicio)) {
      propor({ aula: arraste.aula, dia: arraste.dia, inicio: arraste.inicio });
    }
    setArraste(null);
  }

  function cancelarArraste() {
    inicioArraste.current = null;
    setArraste(null);
  }

  const mudou = mudanca && (mudanca.dia !== mudanca.aula.diaSemana || mudanca.inicio !== mudanca.aula.horaInicio);

  return (
    <div>
      {editavel && (
        <p className="text-sm text-ink-soft mb-3">Arraste uma aula para mudar o dia ou o horário, ou clique nela para escolher.</p>
      )}
      <p role="status" className={aviso ? "text-sm font-bold text-teal bg-teal/10 rounded-xl px-4 py-2.5 mb-3" : "sr-only"}>
        {aviso}
      </p>
      <div className="flex">
        <div className="relative w-12 flex-shrink-0" style={{ height: total + CABECALHO }}>
          {horas.map((h) => (
            <div
              key={h}
              className="absolute right-2 font-mono text-[11px] text-ink-faint -translate-y-2"
              style={{ top: ((h - inicio) / 60) * ALTURA_HORA + CABECALHO }}
            >
              {emHora(h)}
            </div>
          ))}
        </div>
        {dias.map((dia) => {
          const vazio = !comAula.includes(dia);
          return (
            <div
              key={dia}
              ref={(el) => {
                colunas.current[dia] = el;
              }}
              className={`relative border-l border-border ${vazio ? "w-[52px] flex-shrink-0" : "flex-1 min-w-0"} ${arraste?.dia === dia ? "bg-yellow/15" : ""}`}
              style={{ height: total + CABECALHO }}
            >
              <div
                title={dia}
                className={`h-9 flex items-center font-display ${vazio ? "justify-center text-xs text-ink-faint" : "px-2 text-sm"}`}
              >
                {vazio ? dia.slice(0, 3) + (dia.match(/ \d$/)?.[0] ?? "") : dia}
              </div>
              {horas.map((h) => (
                <div
                  key={h}
                  className="absolute left-0 right-0 border-t border-border/70"
                  style={{ top: ((h - inicio) / 60) * ALTURA_HORA + CABECALHO }}
                />
              ))}
              {arraste?.dia === dia && (
                <div
                  className="absolute left-0.5 right-0.5 rounded-[10px] border-2 border-dashed border-ink font-mono text-[11px] font-bold p-1"
                  style={{ top: topoDe(arraste.inicio), height: alturaDe(arraste.aula) }}
                >
                  {arraste.inicio}
                </div>
              )}
              {aulas
                .filter((a) => a.diaSemana === dia)
                .map((a) => {
                  const movendo = arraste?.aula.id === a.id;
                  const estilo = {
                    top: topoDe(a.horaInicio),
                    height: alturaDe(a),
                    ...(movendo ? { transform: `translate(${arraste.dx}px, ${arraste.dy}px)` } : {}),
                  };
                  const classe = "absolute left-1.5 right-1.5 rounded-[10px] bg-yellow text-ink p-2 text-left shadow-[0_1px_0_rgba(15,27,33,0.15)]";
                  const conteudo = (
                    <>
                      <span className="block font-mono text-[10px] font-bold">
                        {a.horaInicio}–{a.horaFim}
                      </span>
                      <span className="block text-xs font-extrabold leading-tight break-words">{a.disciplina}</span>
                      <span className="block text-[10px] text-ink/75 leading-tight">{primeiroESegundoNome(a.professor)}</span>
                    </>
                  );
                  if (!editavel) {
                    return (
                      <div key={a.id} className={classe} style={estilo}>
                        {conteudo}
                      </div>
                    );
                  }
                  return (
                    <button
                      key={a.id}
                      type="button"
                      aria-label={`Mudar ${a.disciplina}, ${a.diaSemana}, ${a.horaInicio} às ${a.horaFim}`}
                      onPointerDown={(e) => pegar(e, a)}
                      onPointerMove={mover}
                      onPointerUp={soltar}
                      onPointerCancel={cancelarArraste}
                      onClick={(e) => {
                        // O clique que vem depois de arrastar não conta; o do teclado (detail 0) sempre conta.
                        if (arrastou.current && e.detail !== 0) return;
                        propor({ aula: a, dia: a.diaSemana, inicio: a.horaInicio });
                      }}
                      className={`${classe} flex flex-col justify-start select-none ${movendo ? "z-20 cursor-grabbing opacity-80 shadow-lg" : "cursor-grab"}`}
                      style={estilo}
                    >
                      <span data-alca className="absolute top-1 right-0.5 p-1 touch-none text-ink/50">
                        <GripVertical aria-hidden="true" className="w-3.5 h-3.5" />
                      </span>
                      {conteudo}
                    </button>
                  );
                })}
            </div>
          );
        })}
      </div>

      {mudanca && (
        <dialog
          ref={janela}
          aria-labelledby="titulo-mudar-aula"
          onCancel={(e) => {
            e.preventDefault();
            if (!salvando) fechar();
          }}
          className="m-auto w-[min(440px,calc(100vw-2rem))] rounded-[18px] bg-surface text-ink p-6 backdrop:bg-ink/50"
        >
          <h3 id="titulo-mudar-aula" className="font-display text-xl mb-1">Mudar {mudanca.aula.disciplina}</h3>
          <p className="text-sm text-ink-soft mb-4">
            Hoje: {mudanca.aula.diaSemana}, {mudanca.aula.horaInicio} às {mudanca.aula.horaFim}, com {mudanca.aula.professor}.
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
                Sem conflitos. A aula vai para {mudanca.dia}, {mudanca.inicio} às {fimDe(mudanca)}.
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
    </div>
  );
}
