// Estilo único para os controles de barra (filtros, exportações, ações).
// Mesma altura, borda e tipografia, para ficarem alinhados na mesma linha.
const BASE = "h-10 inline-flex items-center px-4 rounded-full border border-border-strong bg-surface text-sm font-bold";

export const CONTROLE_SELECT = `${BASE} text-ink outline-none focus:border-ink`;
export const CONTROLE_BOTAO = `${BASE} text-ink-soft hover:text-ink transition-colors`;
export const CONTROLE_PRIMARIO = "h-10 inline-flex items-center px-5 rounded-full bg-yellow text-yellow-ink text-sm font-extrabold hover:shadow-[0_10px_22px_-12px_rgba(241,151,0,0.8)] transition-shadow";
