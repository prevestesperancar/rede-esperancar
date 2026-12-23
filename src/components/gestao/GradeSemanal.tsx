"use client";

import { useRef, useState, type PointerEvent } from "react";
import { GripVertical } from "lucide-react";
import { moverAula } from "@/actions/gestao";
import { duracao, useMudarHorario } from "@/components/gestao/useMudarHorario";
import { emHora, emMinutos } from "@/lib/conflitos-grade";
import { DIAS_GRADE } from "@/lib/horario-turma";

type Aula = { id: string; diaSemana: string; horaInicio: string; horaFim: string; disciplina: string; professor: string };
type Arraste = { aula: Aula; dia: string; inicio: string; dx: number; dy: number };

const ALTURA_HORA = 96;
const CABECALHO = 36;
const PASSO = 15;

// "Maria Clara da Silva" -> "Maria Clara"
const primeiroESegundoNome = (nome: string) => nome.trim().split(/\s+/).slice(0, 2).join(" ");

// Grade semanal: uma coluna por dia. Com `editavel`, os cards podem ser arrastados
// ou clicados para mudar de dia e horário; nada é salvo sem confirmação.
export function GradeSemanal({ aulas, editavel = false }: { aulas: Aula[]; editavel?: boolean }) {
  const colunas = useRef<Record<string, HTMLDivElement | null>>({});
  const inicioArraste = useRef<{ aula: Aula; x: number; y: number; pegou: number } | null>(null);
  const arrastou = useRef(false);
  const [arraste, setArraste] = useState<Arraste | null>(null);

  const comAula = [...new Set(aulas.map((a) => a.diaSemana))];
  const conhecidos = DIAS_GRADE.filter((d) => editavel || comAula.includes(d));
  const dias = [...conhecidos, ...comAula.filter((d) => !DIAS_GRADE.includes(d))];
  const { propor, elementos } = useMudarHorario(moverAula, dias);

  if (aulas.length === 0) {
    return <p className="text-sm text-ink-faint">Esta turma ainda não tem horários cadastrados.</p>;
  }

  // Na edição sobra uma hora livre antes e depois, para dar onde soltar.
  const folga = editavel ? 60 : 0;
  const inicio = Math.max(0, Math.floor(Math.min(...aulas.map((a) => emMinutos(a.horaInicio))) / 60) * 60 - folga);
  const fim = Math.min(1440, Math.ceil(Math.max(...aulas.map((a) => emMinutos(a.horaFim))) / 60) * 60 + folga);
  const total = ((fim - inicio) / 60) * ALTURA_HORA;
  const horas: number[] = [];
  for (let h = inicio; h <= fim; h += 60) horas.push(h);
  const topoDe = (hora: string) => ((emMinutos(hora) - inicio) / 60) * ALTURA_HORA + CABECALHO;
  const alturaDe = (a: Aula) => Math.max((duracao(a) / 60) * ALTURA_HORA - 4, 72);

  const movel = (a: Aula) => ({ ...a, titulo: a.disciplina, pessoa: a.professor });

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
      propor({ item: movel(arraste.aula), dia: arraste.dia, inicio: arraste.inicio });
    }
    setArraste(null);
  }

  function cancelarArraste() {
    inicioArraste.current = null;
    setArraste(null);
  }

  return (
    <div>
      {editavel && (
        <p className="text-sm text-ink-soft mb-3">Arraste uma aula para mudar o dia ou o horário, ou clique nela para escolher.</p>
      )}
      {elementos}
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
                        {a.horaInicio} às {a.horaFim}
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
                        propor({ item: movel(a), dia: a.diaSemana, inicio: a.horaInicio });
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

    </div>
  );
}
