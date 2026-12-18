import Image from "next/image";
import { Etiqueta } from "@/components/ui/Etiqueta";

// Cabeçalho padrão das páginas públicas: título grande à esquerda e foto
// com bloco amarelo (do mesmo tamanho) à direita. Sem foto própria, usa a
// fotografia padrão da Rede.
export function PageHero({
  eyebrow,
  title,
  foto,
}: {
  eyebrow: string;
  title: string;
  foto?: { url: string; alt: string } | null;
}) {
  const imagem = foto?.url ?? "/images/nucleo-maracana.jpg";
  const alt = foto?.alt ?? "Estudantes da Rede Esperançar";
  return (
    <div className="grid lg:grid-cols-12 gap-10 items-center mb-12">
      <div className="lg:col-span-7">
        <Etiqueta>{eyebrow}</Etiqueta>
        <h1 className="font-display text-[clamp(2.4rem,5.4vw,4.6rem)] leading-[0.95] tracking-tight text-balance">
          {title}
        </h1>
      </div>
      <div className="lg:col-span-5 relative">
        <div className="relative">
          <div className="absolute inset-0 translate-x-4 translate-y-4 bg-yellow rounded-[22px]" aria-hidden="true" />
          <div className="relative rounded-[22px] overflow-hidden aspect-[4/3]">
            {foto?.url && foto.url.startsWith("http") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imagem} alt={alt} className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <Image src={imagem} alt={alt} fill sizes="(max-width: 1024px) 100vw, 40vw" className="object-cover" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
