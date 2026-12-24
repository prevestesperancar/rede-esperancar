import { lerTrechos } from "@/lib/texto-rico";

// Mostra o texto com a formatação. Dentro de botões, os links aparecem sem funcionar (semLink).
export function TextoRico({ texto, semLink = false }: { texto: string; semLink?: boolean }) {
  return lerTrechos(texto).map((x, k) => {
    const estilo = [x.b && "font-extrabold", x.i && "italic", (x.u || x.href) && "underline underline-offset-2", x.href && "text-terracotta"].filter(Boolean).join(" ");
    if (x.href && !semLink) return <a key={k} href={x.href} target="_blank" rel="noopener noreferrer" className={estilo}>{x.t}</a>;
    return estilo ? <span key={k} className={estilo}>{x.t}</span> : x.t;
  });
}
