"use client";

import { DIAS, ordenarHorarios, type HorarioDia } from "@/lib/horario-turma";

const HORA = "rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm outline-none focus:border-ink w-[120px]";

export function HorariosTurmaInput({
  horarios,
  onChange,
}: {
  horarios: HorarioDia[];
  onChange: (horarios: HorarioDia[]) => void;
}) {
  const alternar = (dia: string) => {
    if (horarios.some((h) => h.dia === dia)) return onChange(horarios.filter((h) => h.dia !== dia));
    // O dia novo já vem com o horário de outro dia preenchido, para não digitar tudo de novo.
    const base = [...horarios].reverse().find((h) => h.inicio && h.fim);
    onChange(ordenarHorarios([...horarios, { dia, inicio: base?.inicio ?? "", fim: base?.fim ?? "" }]));
  };
  const mudar = (dia: string, campo: "inicio" | "fim", valor: string) =>
    onChange(horarios.map((h) => (h.dia === dia ? { ...h, [campo]: valor } : h)));

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-bold mb-2">Dias e horários</legend>
      <input type="hidden" name="horarios" value={JSON.stringify(horarios)} />
      <div className="flex flex-wrap gap-2">
        {DIAS.map((d) => {
          const marcado = horarios.some((h) => h.dia === d.id);
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={marcado}
              aria-label={d.nome}
              onClick={() => alternar(d.id)}
              className={`text-sm font-bold px-3.5 py-2 rounded-full border ${
                marcado ? "bg-ink text-paper border-ink" : "bg-surface text-ink-soft border-border-strong hover:border-ink"
              }`}
            >
              {d.curto}
            </button>
          );
        })}
      </div>
      {horarios.map((h) => {
        const nome = DIAS.find((d) => d.id === h.dia)?.nome ?? h.dia;
        return (
          <div key={h.dia} className="flex items-center flex-wrap gap-2.5 text-sm">
            <span className="w-[76px] font-bold first-letter:uppercase inline-block">{nome}</span>
            <span className="text-ink-soft">de</span>
            <input type="time" required aria-label={`Início de ${nome}`} value={h.inicio} onChange={(e) => mudar(h.dia, "inicio", e.target.value)} className={HORA} />
            <span className="text-ink-soft">até</span>
            <input type="time" required aria-label={`Término de ${nome}`} value={h.fim} onChange={(e) => mudar(h.dia, "fim", e.target.value)} className={HORA} />
          </div>
        );
      })}
    </fieldset>
  );
}
