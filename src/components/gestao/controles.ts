// Estilo único para os controles de barra (filtros, exportações, ações).
// Mesma altura, borda, sombra e tipografia, para ficarem alinhados na mesma linha.
const BASE =
  "h-10 inline-flex items-center px-4 rounded-full border border-border-strong bg-surface text-sm font-bold shadow-[0_1px_2px_rgba(20,22,31,0.06)] transition-[border-color,box-shadow,color] hover:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow/50";

// Seletores usam a seta da marca (classe `controle-select` em globals.css).
export const CONTROLE_SELECT = `${BASE} controle-select text-ink cursor-pointer pr-9`;
export const CONTROLE_BOTAO = `${BASE} text-ink-soft hover:text-ink cursor-pointer`;
export const CONTROLE_PRIMARIO =
  "h-10 inline-flex items-center px-5 rounded-full bg-yellow text-yellow-ink text-sm font-extrabold shadow-[0_1px_2px_rgba(20,22,31,0.08)] hover:shadow-[0_10px_22px_-12px_rgba(241,151,0,0.8)] transition-shadow";
