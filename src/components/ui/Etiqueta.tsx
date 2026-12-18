import type { ReactNode } from "react";

// Rótulo de seção: uma barra amarela curta e o texto em negrito, sem pílula.
export function Etiqueta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`flex flex-col gap-3 mb-5 ${className}`}>
      <span aria-hidden="true" className="block h-1.5 w-12 rounded-full bg-yellow" />
      <span className="text-[15px] font-extrabold tracking-tight text-ink">{children}</span>
    </span>
  );
}
