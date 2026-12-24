// Formatação leve guardada junto do texto: <b>, <i>, <u> e <a href="…">. Qualquer outra coisa é texto comum.
export type Trecho = { t: string; b?: boolean; i?: boolean; u?: boolean; href?: string };
const MARCA = /<(\/?)([biu])>|<a href="([^"<>]*)">|<\/a>/g;
const TAGS = ["b", "i", "u"] as const;

// Só endereços de site, e-mail e telefone: nada que execute código ao clicar.
export function linkSeguro(bruto: string): string | null {
  const t = bruto.trim();
  if (!t || /[\s"<>]/.test(t)) return null;
  if (/^(mailto:|tel:)\S+$/i.test(t)) return t;
  if (/^[^@/:]+@[^@/:]+\.[^@/:]+$/.test(t)) return `mailto:${t}`;
  const url = /^https?:\/\//i.test(t) ? t : /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(t) ? "" : `https://${t}`;
  try {
    return new URL(url).hostname.includes(".") ? url : null;
  } catch {
    return null;
  }
}

export function lerTrechos(texto: string): Trecho[] {
  const saida: Trecho[] = [];
  const estado: Omit<Trecho, "t"> = {};
  let fim = 0;
  const guardar = (t: string) => { if (t) saida.push({ t, ...estado }); };
  for (const m of texto.matchAll(MARCA)) {
    guardar(texto.slice(fim, m.index));
    fim = m.index + m[0].length;
    if (m[2]) estado[m[2] as "b" | "i" | "u"] = !m[1] || undefined;
    else estado.href = (m[3] !== undefined && linkSeguro(m[3])) || undefined;
  }
  guardar(texto.slice(fim));
  return saida;
}

export function escreverTrechos(trechos: Trecho[]): string {
  const juntos: Trecho[] = [];
  for (const x of trechos) {
    const a = juntos.at(-1);
    if (a && !a.b === !x.b && !a.i === !x.i && !a.u === !x.u && a.href === x.href) a.t += x.t;
    else if (x.t) juntos.push({ ...x });
  }
  return juntos
    .map((x) => {
      if (!x.t.trim() && !x.href) return x.t;
      const dentro = TAGS.reduceRight((t, k) => (x[k] ? `<${k}>${t}</${k}>` : t), x.t);
      return x.href ? `<a href="${x.href}">${dentro}</a>` : dentro;
    })
    .join("");
}

export const semFormato = (texto: string) => texto.replace(MARCA, "");

// Refaz as marcas a partir do que foi entendido: nada solto, cortado ou inseguro vai para o banco.
export function limparTexto(bruto: unknown, max: number): string {
  if (typeof bruto !== "string") return "";
  let sobra = max;
  const trechos = lerTrechos(bruto.trim().slice(0, max * 4)).map((x) => { const t = x.t.slice(0, sobra); sobra -= t.length; return { ...x, t }; });
  return semFormato(escreverTrechos(trechos)).trim() ? escreverTrechos(trechos).trim() : "";
}
