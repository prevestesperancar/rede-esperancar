export const CARTAO = "bg-surface border border-border rounded-[18px] p-5";
export const CAMPO = "w-full rounded-xl border border-border-strong bg-surface px-3 py-2.5 text-sm outline-none focus:border-ink";
export const ROTULO = "flex flex-col gap-1.5 text-sm font-bold";
export const PRIMARIO = "inline-flex items-center justify-center gap-2 rounded-full bg-yellow text-yellow-ink px-5 py-2.5 text-sm font-extrabold disabled:opacity-50";
export const SECUNDARIO = "inline-flex items-center justify-center gap-2 rounded-full border border-border-strong bg-surface px-4 py-2.5 text-sm font-bold hover:border-ink disabled:opacity-50";

export async function lerErro(r: Response): Promise<string> {
  return ((await r.json().catch(() => ({}))) as { erro?: string }).erro ?? "Não deu certo agora. Tente de novo.";
}
