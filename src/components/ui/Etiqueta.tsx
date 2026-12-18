import type { ReactNode } from "react";
import { Star } from "@/components/ui/Star";

// Rótulo de seção do site público: pílula amarela, texto em caixa normal.
export function Etiqueta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full bg-yellow px-3.5 py-1.5 text-[13px] font-bold text-yellow-ink mb-4 ${className}`}
    >
      <Star className="w-2 h-2" />
      {children}
    </span>
  );
}
