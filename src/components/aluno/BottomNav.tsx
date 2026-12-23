"use client";

import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { usePathname } from "next/navigation";
import { ABAS_ALUNO, abaAtiva } from "@/lib/menus";

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-surface border-t border-border">
      <div className="max-w-md mx-auto flex justify-around px-2 py-3.5 pb-5">
        {ABAS_ALUNO.map((item) => {
          const active = abaAtiva(item, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-1 flex-1 text-[11px] font-bold ${
                active ? "text-ink" : "text-ink-faint"
              }`}
            >
              <span
                className={`w-[22px] h-[22px] rounded-[7px] flex items-center justify-center text-[13px] ${
                  active ? "bg-yellow" : ""
                }`}
              >
                <Icone nome={item.icon} className="w-5 h-5 mx-auto" />
              </span>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
