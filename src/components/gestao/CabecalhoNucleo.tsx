// Nome do núcleo no topo das telas de gestão, no padrão do site:
// barra amarela curta e texto em negrito.
export function CabecalhoNucleo({ nome }: { nome: string }) {
  return (
    <div className="flex flex-col gap-2.5 mb-3">
      <span aria-hidden="true" className="block h-1.5 w-10 rounded-full bg-yellow" />
      <span className="text-[13px] font-extrabold uppercase tracking-wide text-ink-soft">{nome}</span>
    </div>
  );
}
