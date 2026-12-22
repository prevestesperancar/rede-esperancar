// Gráficos do perfil dos estudantes. Cada tipo de dado usa um formato próprio:
// - "rosca": categorias poucas, em proporção (gênero, raça/cor)
// - "colunas": faixas ordenadas (renda familiar)
// - "barras": listas longas (curso desejado, bairro)
type Dado = { label: string; total: number };
export type TipoGrafico = "rosca" | "colunas" | "barras";

const CORES = ["var(--teal)", "var(--terracotta)", "var(--yellow)", "var(--ink)", "var(--ink-faint)", "var(--border-strong)"];

const pct = (valor: number, soma: number) => (soma > 0 ? Math.round((valor / soma) * 100) : 0);

// Ordem natural das faixas de renda (em vez da ordem por quantidade).
const ORDEM_RENDA = [
  "Até R$ 218",
  "De R$ 218 a R$ 500",
  "De R$ 500 a R$ 1.000",
  "De R$ 1.000 a R$ 2.000",
  "Acima de R$ 2.000",
  "Prefiro não informar",
];

function Rosca({ dados }: { dados: Dado[] }) {
  const soma = dados.reduce((acc, d) => acc + d.total, 0);
  const raio = 52;
  const circ = 2 * Math.PI * raio;
  let acumulado = 0;
  return (
    <div className="flex items-center gap-6 flex-wrap">
      <svg viewBox="0 0 140 140" className="w-36 h-36 flex-shrink-0" role="img" aria-label="Distribuição">
        <g transform="rotate(-90 70 70)">
        <circle cx="70" cy="70" r={raio} fill="none" stroke="var(--paper)" strokeWidth="20" />
        {dados.map((d, i) => {
          const tamanho = soma > 0 ? (d.total / soma) * circ : 0;
          const deslocamento = -acumulado;
          acumulado += tamanho;
          return (
            <circle
              key={d.label}
              cx="70"
              cy="70"
              r={raio}
              fill="none"
              stroke={CORES[i % CORES.length]}
              strokeWidth="20"
              strokeDasharray={`${tamanho} ${circ - tamanho}`}
              strokeDashoffset={deslocamento}
            />
          );
        })}
        </g>
        <text x="70" y="70" textAnchor="middle" dominantBaseline="central" className="fill-ink font-mono text-[18px] font-bold">
          {soma}
        </text>
      </svg>
      <ul className="flex flex-col gap-2.5 min-w-[180px] flex-1">
        {dados.map((d, i) => (
          <li key={d.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: CORES[i % CORES.length] }} />
              <span className="text-[13px] font-semibold text-ink truncate">{d.label}</span>
            </span>
            <span className="font-mono text-[13px] flex-shrink-0">
              <span className="font-bold text-ink">{pct(d.total, soma)}%</span>
              <span className="text-ink-faint"> · {d.total}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Colunas({ dados }: { dados: Dado[] }) {
  const ordenados = [...dados].sort((a, b) => {
    const ia = ORDEM_RENDA.indexOf(a.label);
    const ib = ORDEM_RENDA.indexOf(b.label);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const soma = ordenados.reduce((acc, d) => acc + d.total, 0);
  const max = Math.max(1, ...ordenados.map((d) => d.total));
  return (
    <div className="flex items-end gap-3 h-52 pt-6">
      {ordenados.map((d, i) => (
        <div key={d.label} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full">
          <span className="font-mono text-[12px] font-bold text-ink mb-1">{d.total}</span>
          <span className="font-mono text-[10px] text-ink-faint mb-1">{pct(d.total, soma)}%</span>
          <div
            className="w-full rounded-t-[10px]"
            style={{ height: `${(d.total / max) * 100}%`, backgroundColor: CORES[i % 3] }}
          />
          <span className="mt-2 text-[11px] text-ink-soft text-center leading-tight min-h-[28px]">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

function BarrasHorizontais({ dados }: { dados: Dado[] }) {
  const soma = dados.reduce((acc, d) => acc + d.total, 0);
  const max = Math.max(1, ...dados.map((d) => d.total));
  return (
    <ul className="flex flex-col gap-3">
      {dados.map((d, i) => (
        <li key={d.label}>
          <div className="flex items-baseline justify-between gap-3 mb-1">
            <span className="text-[13px] font-semibold text-ink leading-snug">{d.label}</span>
            <span className="font-mono text-[12px] flex-shrink-0">
              <span className="font-bold text-ink">{d.total}</span>
              <span className="text-ink-faint"> · {pct(d.total, soma)}%</span>
            </span>
          </div>
          <div className="h-3 rounded-r-full bg-paper overflow-hidden">
            <div className="h-full rounded-r-full" style={{ width: `${(d.total / max) * 100}%`, backgroundColor: CORES[i % 3] }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function GraficoBarras({ dados, tipo = "barras" }: { dados: Dado[]; tipo?: TipoGrafico }) {
  if (dados.length === 0) return <p className="text-xs text-ink-faint">Sem dados ainda.</p>;
  if (tipo === "rosca") return <Rosca dados={dados} />;
  if (tipo === "colunas") return <Colunas dados={dados} />;
  return <BarrasHorizontais dados={dados} />;
}
