// Mosaico de fotos: a primeira aparece grande, as demais em tamanho maior
// que quadradinhos. Usado nas páginas públicas e na home.
type Foto = { id: string; url: string; legenda: string | null };

export function MosaicoFotos({ fotos, alt }: { fotos: Foto[]; alt: string }) {
  if (fotos.length === 0) return null;
  const [destaque, ...demais] = fotos;
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 auto-rows-[190px] md:auto-rows-[230px] gap-3 md:gap-4">
      <figure className="col-span-2 row-span-2 relative overflow-hidden rounded-[22px] group">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={destaque.url}
          alt={destaque.legenda ?? alt}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
        />
      </figure>
      {demais.map((f) => (
        <figure key={f.id} className="relative overflow-hidden rounded-[18px] group">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={f.url}
            alt={f.legenda ?? alt}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
        </figure>
      ))}
    </div>
  );
}
