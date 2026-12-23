import Link from "next/link";

type Historia = {
  nome: string;
  curso: string | null;
  universidade: string | null;
  quote: string;
  fotoUrl: string | null;
  nucleo?: { nome: string; slug: string; ativo: boolean } | null;
};

export function CartaoHistoria({ historia: h }: { historia: Historia }) {
  return (
    <figure className="bg-paper text-ink border border-border rounded-[18px] p-6 shadow-sm flex flex-col gap-5">
      <blockquote className="text-[15px] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">&ldquo;{h.quote}&rdquo;</blockquote>
      <figcaption className="mt-auto flex items-center gap-3">
        {h.fotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={h.fotoUrl} alt={h.nome} className="w-11 h-11 rounded-full object-cover flex-shrink-0 border border-ink/10" />
        ) : (
          <span className="w-11 h-11 rounded-full bg-yellow flex items-center justify-center font-display text-sm flex-shrink-0">
            {h.nome.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
          </span>
        )}
        <span>
          <span className="block font-extrabold text-sm">{h.nome}</span>
          <span className="block text-xs opacity-70 font-mono">{[h.curso, h.universidade].filter(Boolean).join(" · ")}</span>
          {h.nucleo?.ativo && (
            <Link href={`/nucleos/${h.nucleo.slug}`} className="block text-xs font-bold mt-0.5 hover:underline">
              {h.nucleo.nome}
            </Link>
          )}
        </span>
      </figcaption>
    </figure>
  );
}
