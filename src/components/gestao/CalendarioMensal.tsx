import Link from "next/link";

type Item = { id: string; titulo: string; data: Date };

const FUSO = "America/Sao_Paulo";
const chaveDia = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: FUSO }); // YYYY-MM-DD
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

// Calendário de um mês. `mes` no formato YYYY-MM; links de navegação mantêm a vista.
export function CalendarioMensal({ itens, mes, base }: { itens: Item[]; mes: string; base: string }) {
  const [ano, mesNum] = mes.split("-").map(Number);
  const primeiro = new Date(Date.UTC(ano, mesNum - 1, 1));
  const diasNoMes = new Date(Date.UTC(ano, mesNum, 0)).getUTCDate();
  const offset = primeiro.getUTCDay();
  const celulas: (number | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: diasNoMes }, (_, i) => i + 1),
  ];
  while (celulas.length % 7 !== 0) celulas.push(null);

  const porDia: Record<string, Item[]> = {};
  itens.forEach((i) => {
    const k = chaveDia(i.data);
    (porDia[k] ??= []).push(i);
  });

  const mesAnterior = new Date(Date.UTC(ano, mesNum - 2, 1)).toISOString().slice(0, 7);
  const mesSeguinte = new Date(Date.UTC(ano, mesNum, 1)).toISOString().slice(0, 7);
  const titulo = primeiro.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  const hojeChave = chaveDia(new Date());

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <Link href={`${base}&mes=${mesAnterior}`} className="text-sm font-bold px-3 py-1.5 rounded-full border border-border-strong">
          Anterior
        </Link>
        <span className="font-display text-lg capitalize">{titulo}</span>
        <Link href={`${base}&mes=${mesSeguinte}`} className="text-sm font-bold px-3 py-1.5 rounded-full border border-border-strong">
          Próximo
        </Link>
      </div>
      <div className="grid grid-cols-7 border-t border-l border-border bg-surface rounded-[14px] overflow-hidden">
        {DIAS.map((d) => (
          <div key={d} className="font-mono text-[11px] font-bold text-ink-soft uppercase text-center py-2 border-r border-b border-border bg-paper">
            {d}
          </div>
        ))}
        {celulas.map((dia, idx) => {
          const chave = dia ? `${ano}-${String(mesNum).padStart(2, "0")}-${String(dia).padStart(2, "0")}` : "";
          const eventosDia = dia ? porDia[chave] ?? [] : [];
          return (
            <div key={idx} className="min-h-[96px] p-1.5 border-r border-b border-border">
              {dia && (
                <>
                  <div
                    className={`font-mono text-xs font-bold mb-1 ${
                      chave === hojeChave ? "inline-flex w-6 h-6 items-center justify-center rounded-full bg-yellow text-ink" : "text-ink-soft"
                    }`}
                  >
                    {dia}
                  </div>
                  <div className="flex flex-col gap-1">
                    {eventosDia.map((e) => (
                      <div key={e.id} className="text-[11px] font-bold leading-tight rounded-md bg-yellow text-ink px-1.5 py-1 truncate" title={e.titulo}>
                        {e.titulo}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
