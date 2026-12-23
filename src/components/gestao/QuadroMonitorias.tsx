"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { GripVertical } from "lucide-react";
import { moverMonitoria } from "@/actions/gestao";
import { useMudarHorario, type ItemMovel } from "@/components/gestao/useMudarHorario";
import { DIAS_MONITORIA } from "@/lib/dias";

type Cartao = ItemMovel & { podeMover: boolean; conteudo: ReactNode };

// Uma coluna por dia. Arrastar troca o dia; o horário é ajustado na janela de confirmação.
export function QuadroMonitorias({ cartoes }: { cartoes: Cartao[] }) {
  const quadro = useRef<HTMLDivElement>(null);
  const colunas = useRef<Record<string, HTMLDivElement | null>>({});
  const inicio = useRef<{ cartao: Cartao; x: number; y: number; rolagem: number } | null>(null);
  const arrastou = useRef(false);
  const [arraste, setArraste] = useState<{ cartao: Cartao; dia: string; dx: number; dy: number } | null>(null);

  const editavel = cartoes.some((c) => c.podeMover);
  const comItens = [...new Set(cartoes.map((c) => c.diaSemana))];
  const dias = [
    ...DIAS_MONITORIA.filter((d) => editavel || comItens.includes(d)),
    ...comItens.filter((d) => !DIAS_MONITORIA.includes(d)),
  ];
  const { propor, elementos } = useMudarHorario(moverMonitoria, dias);

  function pegar(e: PointerEvent<HTMLDivElement>, cartao: Cartao) {
    arrastou.current = false;
    const alvo = e.target as Element;
    const naAlca = alvo.closest("[data-alca]");
    // Links, botões e campos do card continuam funcionando; no toque, só a alça arrasta.
    if (!cartao.podeMover || e.button !== 0 || (!naAlca && (e.pointerType !== "mouse" || alvo.closest("a,button,input,select,form")))) return;
    inicio.current = { cartao, x: e.clientX, y: e.clientY, rolagem: quadro.current?.scrollLeft ?? 0 };
  }

  function mover(e: PointerEvent<HTMLDivElement>) {
    const origem = inicio.current;
    const area = quadro.current;
    if (!origem || !area) return;
    if (!arrastou.current) {
      if (Math.hypot(e.clientX - origem.x, e.clientY - origem.y) < 6) return;
      arrastou.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    // Perto da borda, o quadro rola para alcançar os dias que não cabem na tela.
    const borda = area.getBoundingClientRect();
    if (e.clientX > borda.right - 50) area.scrollLeft += 16;
    else if (e.clientX < borda.left + 50) area.scrollLeft -= 16;
    const dia =
      dias.find((d) => {
        const r = colunas.current[d]?.getBoundingClientRect();
        return r && e.clientX >= r.left && e.clientX < r.right;
      }) ?? origem.cartao.diaSemana;
    setArraste({ cartao: origem.cartao, dia, dx: e.clientX - origem.x + area.scrollLeft - origem.rolagem, dy: e.clientY - origem.y });
  }

  function soltar() {
    inicio.current = null;
    if (arraste && arraste.dia !== arraste.cartao.diaSemana) {
      propor({ item: arraste.cartao, dia: arraste.dia, inicio: arraste.cartao.horaInicio });
    }
    setArraste(null);
  }

  if (cartoes.length === 0) return <p className="text-sm text-ink-faint p-5">Nenhuma monitoria ainda.</p>;

  return (
    <div>
      {editavel && (
        <p className="text-sm text-ink-soft mb-3">
          Arraste uma monitoria para outro dia. Para mudar só o horário, clique nos pontinhos do card.
        </p>
      )}
      {elementos}
      <div ref={quadro} className="flex gap-2 overflow-x-auto pb-2 items-stretch">
        {dias.map((dia) => {
          const itens = cartoes.filter((c) => c.diaSemana === dia);
          const vazio = itens.length === 0;
          return (
            <div
              key={dia}
              ref={(el) => {
                colunas.current[dia] = el;
              }}
              className={`border rounded-[18px] p-2.5 ${vazio ? "w-[50px] flex-shrink-0" : "flex-1 min-w-[168px] max-w-[320px]"} ${
                arraste && arraste.dia === dia && arraste.cartao.diaSemana !== dia ? "border-ink border-dashed bg-yellow/20" : "border-border bg-paper"
              }`}
            >
              <div title={dia} className={`flex items-center pb-2.5 ${vazio ? "justify-center text-ink-faint" : "justify-between px-1.5"}`}>
                <span className={`font-display ${vazio ? "text-xs" : "text-base"}`}>{vazio ? dia.slice(0, 3) : dia}</span>
                {!vazio && <span className="font-mono text-[11px] font-bold text-ink-soft">{itens.length}</span>}
              </div>
              <div className="flex flex-col gap-2.5">
                {itens.map((c) => {
                  const movendo = arraste?.cartao.id === c.id;
                  return (
                    <div
                      key={c.id}
                      data-monitoria={c.id}
                      onPointerDown={(e) => pegar(e, c)}
                      onPointerMove={mover}
                      onPointerUp={soltar}
                      onPointerCancel={() => {
                        inicio.current = null;
                        setArraste(null);
                      }}
                      className={`relative bg-surface border border-border rounded-[14px] p-3.5 shadow-[0_1px_0_rgba(15,27,33,0.06)] ${
                        c.podeMover ? "cursor-grab select-none" : ""
                      } ${movendo ? "z-20 cursor-grabbing opacity-85 shadow-lg" : ""}`}
                      style={movendo ? { transform: `translate(${arraste.dx}px, ${arraste.dy}px)` } : undefined}
                    >
                      {c.podeMover && (
                        <button
                          type="button"
                          data-alca
                          aria-label={`Mudar ${c.titulo}, ${c.diaSemana}, ${c.horaInicio} às ${c.horaFim}`}
                          onClick={(e) => {
                            if (arrastou.current && e.detail !== 0) return;
                            propor({ item: c, dia: c.diaSemana, inicio: c.horaInicio });
                          }}
                          className="absolute top-2 right-1.5 p-1.5 touch-none text-ink-faint hover:text-ink"
                        >
                          <GripVertical aria-hidden="true" className="w-4 h-4" />
                        </button>
                      )}
                      {c.conteudo}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
