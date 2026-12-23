"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone } from "@/components/ui/Icone";
import { MENU_ADMIN, itemAtivo } from "@/lib/menus";

export function AdminNav() {
  const pathname = usePathname();
  return (
    <>
      {MENU_ADMIN.map((item) => {
        const ativo = itemAtivo(item.href, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={ativo ? "page" : undefined}
            className={`flex items-center gap-2 px-3 py-2 rounded-[10px] ${ativo ? "bg-yellow text-yellow-ink" : "hover:text-ink"}`}
          >
            <Icone nome={item.icon} className="w-4 h-4" />
            {item.label}
          </Link>
        );
      })}
    </>
  );
}
