// Gráficos do perfil dos estudantes, com cores da marca (funcionam no modo escuro).
type Dado = { label: string; total: number };

const PALETA = ["var(--teal)", "var(--yellow)", "var(--terracotta)", "var(--ink)", "var(--ink-faint)", "var(--border-strong)"];

const pct = (valor: number, soma: number) => (soma > 0 ? Math.round((valor / soma) * 100) : 0);

// Para até 4 categorias: uma barra segmentada de 100% com legenda (fica claro a proporção de cada uma).
function Segmentado({ dados }: { dados: Dado[] }) {
  const soma = dados.reduce((acc, d) => acc + d.total, 0);
  return (
    <div>
      <div className="flex h-3.5 rounded-full overflow-hidden bg-paper">
        {dados.map((d, i) =>
          d.total > 0 ? (
            <div
              key={d.label}
              title={`${d.label}: ${d.total}`}
              style={{ width: `${pct(d.total, soma)}%`, backgroundColor: PALETA[i % PALETA.length] }}
            />
          ) : null
        )}
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {dados.map((d, i) => (
          <li key={d.label} className="flex items-center justify-between gap-3 text-[13px]">
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: PALETA[i % PALETA.length] }} />
              <span className="font-semibold text-ink truncate">{d.label}</span>
            </span>
            <span className="font-mono text-ink-soft flex-shrink-0">
              <span className="font-bold text-ink">{pct(d.total, soma)}%</span>
              <span className="text-ink-faint"> · {d.total}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Lista com barras de uma cor só. A primeira (maior) fica em destaque.
function Barras({ dados }: { dados: Dado[] }) {
  const soma = dados.reduce((acc, d) => acc + d.total, 0);
  const max = Math.max(1, ...dados.map((d) => d.total));
  return (
    <ul className="flex flex-col gap-3">
      {dados.map((d, i) => (
        <li key={d.label}>
          <div className="flex items-baseline justify-between gap-3 mb-1.5">
            <span className={`text-[13px] leading-snug ${i === 0 ? "font-bold text-ink" : "font-semibold text-ink/80"}`}>
              {d.label}
            </span>
            <span className="font-mono text-[12px] flex-shrink-0">
              <span className="font-bold text-ink">{pct(d.total, soma)}%</span>
              <span className="text-ink-faint"> · {d.total}</span>
            </span>
          </div>
          <div className="h-2 rounded-full bg-paper overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${(d.total / max) * 100}%`,
                backgroundColor: i === 0 ? "var(--teal)" : "color-mix(in srgb, var(--teal) 45%, transparent)",
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function GraficoBarras({ dados }: { dados: Dado[] }) {
  if (dados.length === 0) return <p className="text-xs text-ink-faint">Sem dados ainda.</p>;
  // Poucas categorias: proporção em barra segmentada. Muitas: barras com maior destaque.
  return dados.length <= 4 ? <Segmentado dados={dados} /> : <Barras dados={dados} />;
}
