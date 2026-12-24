"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { itemAtivo, menuDaGestao, type ItemMenu } from "@/lib/menus";
import { Icone } from "@/components/ui/Icone";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NotificationBell } from "@/components/common/NotificationBell";
import { ehProfessorDeRedacao } from "@/lib/redacao-professor";

const ROLE_LABEL: Record<string, string> = {
  COORDENACAO: "Coordenação",
  PROFESSOR: "Professor(a)",
  APOIO_PSICOSSOCIAL: "Apoio psicossocial",
  APOIO_PEDAGOGICO: "Apoio pedagógico",
  MONITOR: "Monitor(a)",
  ADMIN: "Admin",
};

function Contador({ total, ativo = false }: { total: number; ativo?: boolean }) {
  return (
    <span className={`inline-flex items-center justify-center flex-shrink-0 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] leading-none font-bold tabular-nums ${ativo ? "bg-yellow-ink text-yellow" : "bg-star text-white"}`}>
      {total > 99 ? "99+" : total}
    </span>
  );
}

export function Sidebar({
  userName,
  nucleoNome,
  pendentesCount,
  solicitacoesPendentesCount = 0,
  role,
  materia,
  areasPedagogicas = [],
  drive = false,
  fotoUrl,
  notificacoes = [],
  naoLidas = 0,
}: {
  userName: string;
  nucleoNome: string;
  pendentesCount: number;
  solicitacoesPendentesCount?: number;
  role: string;
  materia?: string | null;
  areasPedagogicas?: string[];
  drive?: boolean;
  fotoUrl?: string | null;
  notificacoes?: {
    id: string;
    tipo: string;
    mensagem: string;
    link: string | null;
    lida: boolean;
    createdAt: Date;
  }[];
  naoLidas?: number;
}) {
  const pathname = usePathname();

  const grupos = menuDaGestao(role, {
    professorDeRedacao: ehProfessorDeRedacao(materia),
    areasPedagogicas,
    drive,
  });
  // Com muitas opções, os grupos abrem e fecham; com poucas, fica tudo à vista.
  const recolhivel = grupos.reduce((n, g) => n + g.itens.length, 0) > 12;
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});

  const pendencias = (href: string) =>
    href === "/gestao/inscricoes" ? pendentesCount : href === "/gestao/solicitacoes" ? solicitacoesPendentesCount : 0;

  const linkDoItem = (item: ItemMenu) => {
    const active = itemAtivo(item.href, pathname);
    const total = pendencias(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-[10px] text-sm font-semibold transition-colors ${
          active
            ? "bg-yellow text-yellow-ink font-extrabold"
            : "text-paper/65 hover:bg-white/5 hover:text-paper"
        }`}
      >
        <span className="flex items-center gap-2.5"><Icone nome={item.icon} className="w-[18px] h-[18px]" />{item.label}</span>
        {total > 0 && (
          <Contador total={total} ativo={active} />
        )}
      </Link>
    );
  };

  return (
    <aside className="w-[244px] flex-shrink-0 bg-ink text-paper p-[18px] flex flex-col sticky top-0 h-screen">
      <div className="flex items-center justify-between gap-2.5 mb-7">
        <div className="flex items-center gap-2.5">
          <span className="rounded-xl bg-paper px-3 py-2 flex items-center">
            <Image
              src="/images/logo-rede.png"
              alt="Rede Esperançar"
              width={160} height={80} className="h-8 w-auto"
            />
          </span>
        </div>
        <NotificationBell notificacoes={notificacoes} naoLidas={naoLidas} dark />
      </div>

      <nav className="flex flex-col gap-0.5 flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {grupos.map((grupo) => {
          if (!grupo.titulo) return grupo.itens.map(linkDoItem);
          const titulo = grupo.titulo;
          const aberto = !recolhivel || (abertos[titulo] ?? grupo.itens.some((i) => itemAtivo(i.href, pathname)));
          const total = grupo.itens.reduce((n, i) => n + pendencias(i.href), 0);
          return (
            <div key={titulo} className="mt-3">
              {recolhivel ? (
                <button
                  type="button"
                  aria-expanded={aberto}
                  onClick={() => setAbertos((a) => ({ ...a, [titulo]: !aberto }))}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left whitespace-nowrap rounded-[10px] text-sm font-extrabold text-paper hover:bg-white/5"
                >
                  {titulo}
                  <span className="flex items-center gap-1.5 flex-shrink-0">
                    {!aberto && total > 0 && (
                      <Contador total={total} />
                    )}
                    <ChevronDown aria-hidden="true" className={`w-4 h-4 text-paper/55 transition-transform ${aberto ? "rotate-180" : ""}`} />
                  </span>
                </button>
              ) : (
                <div className="px-3 pb-1 text-xs font-extrabold text-paper/55">{titulo}</div>
              )}
              {aberto && <div className="flex flex-col gap-0.5">{grupo.itens.map(linkDoItem)}</div>}
            </div>
          );
        })}
      </nav>

      <Link
        href="/gestao/perfil"
        className={`flex items-center gap-2.5 pt-4 pb-1 border-t border-white/10 rounded-[10px] -mx-1 px-1 flex-shrink-0 ${
          pathname === "/gestao/perfil" ? "text-yellow" : "hover:opacity-80"
        }`}
      >
        <div className="w-9 h-9 rounded-full bg-yellow text-yellow-ink flex items-center justify-center font-display text-xs flex-shrink-0 overflow-hidden">
          {fotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fotoUrl} alt={userName} className="w-full h-full object-cover" />
          ) : (
            userName
              .split(" ")
              .slice(0, 2)
              .map((p) => p[0])
              .join("")
              .toUpperCase()
          )}
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-bold truncate">{userName}</div>
          <div className="text-[11px] text-paper/55 font-mono truncate">
            {ROLE_LABEL[role] ?? role} · {nucleoNome}
          </div>
        </div>
      </Link>
    </aside>
  );
}
