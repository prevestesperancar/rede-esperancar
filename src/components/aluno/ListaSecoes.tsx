import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { ABAS_ALUNO } from "@/lib/menus";

export function ListaSecoes({ aba }: { aba: string }) {
  const secoes = ABAS_ALUNO.find((a) => a.href === aba)?.secoes ?? [];
  return (
    <div className="flex flex-col gap-3">
      {secoes.map((s) => (
        <Link key={s.href} href={s.href} className="flex items-center gap-3.5 bg-surface border border-border rounded-2xl p-4">
          <span className="w-11 h-11 rounded-xl bg-yellow text-ink flex items-center justify-center flex-shrink-0">
            <Icone nome={s.icon} className="w-5 h-5" />
          </span>
          <span className="min-w-0">
            <span className="block font-extrabold text-[15px]">{s.label}</span>
            <span className="block text-[13px] text-ink-soft">{s.descricao}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
