// Gráfico de barras horizontais: cada linha mostra rótulo, barra proporcional ao maior valor,
// contagem e percentual sobre o total. Cores vêm das variáveis da marca (funcionam no modo escuro).
const CORES = ["var(--teal)", "var(--terracotta)", "var(--yellow)", "var(--ink)", "var(--ink-faint)", "var(--border-strong)"];

export function GraficoBarras({ dados }: { dados: { label: string; total: number }[] }) {
  const soma = dados.reduce((acc, d) => acc + d.total, 0);
  const max = Math.max(1, ...dados.map((d) => d.total));
  if (dados.length === 0) return <p className="text-xs text-ink-faint">Sem dados ainda.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {dados.map((d, i) => {
        const pct = soma > 0 ? Math.round((d.total / soma) * 100) : 0;
        return (
          <li key={d.label}>
            <div className="flex items-baseline justify-between gap-3 mb-1">
              <span className="text-[13px] font-semibold text-ink leading-snug">{d.label}</span>
              <span className="font-mono text-[12px] text-ink-soft flex-shrink-0">
                {d.total} <span className="text-ink-faint">· {pct}%</span>
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-paper overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{ width: `${(d.total / max) * 100}%`, backgroundColor: CORES[i % CORES.length] }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
