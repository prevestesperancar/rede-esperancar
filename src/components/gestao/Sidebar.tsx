"use client";

import Image from "next/image";
import { AREAS_PEDAGOGICAS } from "@/lib/pedagogico";
import { Icone } from "@/components/ui/Icone";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NotificationBell } from "@/components/common/NotificationBell";
import { ehProfessorDeRedacao } from "@/lib/redacao-professor";

const ITEMS_COORDENACAO = [
  { href: "/gestao", label: "Dashboard", icon: "home" },
  { href: "/gestao/estudantes", label: "Estudantes", icon: "estudantes" },
  { href: "/gestao/turmas", label: "Turmas", icon: "turmas" },
  { href: "/gestao/professores", label: "Professores", icon: "professores" },
  { href: "/gestao/materiais", label: "Materiais", icon: "materiais" },
  { href: "/gestao/historias", label: "Histórias", icon: "historias" },
  { href: "/gestao/monitorias", label: "Monitorias", icon: "monitorias" },
  { href: "/gestao/redacoes", label: "Redação", icon: "redacao" },
  { href: "/gestao/eventos", label: "Eventos", icon: "eventos" },
  { href: "/gestao/avisos", label: "Avisos", icon: "avisos" },
  { href: "/gestao/simulados", label: "Simulados", icon: "simulados" },
  { href: "/gestao/questoes", label: "Banco de questões", icon: "questoes" },
  { href: "/gestao/identidade", label: "Identidade", icon: "identidade" },
  { href: "/gestao/artes", label: "Gerar arte", icon: "artes" },
  { href: "/gestao/frequencia", label: "Frequência detalhada", icon: "frequencia" },
  { href: "/gestao/formularios", label: "Formulários", icon: "formularios" },
  { href: "/gestao/inscricoes", label: "Inscrições", icon: "inscricoes" },
  { href: "/gestao/usuarios", label: "Usuários", icon: "usuarios" },
];

const ITEMS_PROFESSOR = [
  { href: "/gestao", label: "Dashboard", icon: "home" },
  { href: "/gestao/estudantes", label: "Estudantes", icon: "estudantes" },
  { href: "/gestao/materiais", label: "Materiais", icon: "materiais" },
  { href: "/gestao/monitorias", label: "Minha grade", icon: "monitorias" },
  { href: "/gestao/solicitacoes", label: "Solicitações", icon: "historias" },
  { href: "/gestao/redacoes", label: "Redação", icon: "redacao" },
  { href: "/gestao/eventos", label: "Eventos", icon: "eventos" },
  { href: "/gestao/avisos", label: "Avisos", icon: "avisos" },
  { href: "/gestao/simulados/minhas-questoes", label: "Simulados", icon: "simulados" },
  { href: "/gestao/questoes", label: "Banco de questões", icon: "questoes" },
];

const ITEMS_APOIO = [
  { href: "/gestao", label: "Dashboard", icon: "home" },
  { href: "/gestao/solicitacoes", label: "Solicitações", icon: "historias" },
  { href: "/gestao/estudantes", label: "Estudantes", icon: "estudantes" },
  { href: "/gestao/identidade", label: "Identidade", icon: "identidade" },
  { href: "/gestao/artes", label: "Gerar arte", icon: "artes" },
  { href: "/gestao/frequencia", label: "Frequência detalhada", icon: "frequencia" },
  { href: "/gestao/simulados", label: "Desempenho em simulados", icon: "simulados" },
];

const ITEMS_ADMIN = [{ href: "/admin/usuarios", label: "Usuários", icon: "usuarios" }];

const ROLE_LABEL: Record<string, string> = {
  COORDENACAO: "Coordenação",
  PROFESSOR: "Professor(a)",
  APOIO_PSICOSSOCIAL: "Apoio psicossocial",
  APOIO_PEDAGOGICO: "Apoio pedagógico",
  ADMIN: "Admin",
};

export function Sidebar({
  userName,
  nucleoNome,
  pendentesCount,
  solicitacoesPendentesCount = 0,
  role,
  materia,
  areasPedagogicas = [],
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

  const items =
    role === "PROFESSOR"
      ? ehProfessorDeRedacao(materia)
        ? ITEMS_PROFESSOR
        : ITEMS_PROFESSOR.filter((item) => item.href !== "/gestao/redacoes")
      : role === "APOIO_PSICOSSOCIAL"
      ? ITEMS_APOIO
      : role === "APOIO_PEDAGOGICO"
      ? [
          { href: "/gestao", label: "Dashboard", icon: "home" as const },
          ...AREAS_PEDAGOGICAS.filter((a) => areasPedagogicas.includes(a.id)).map((a) => ({ href: a.href, label: a.rotulo, icon: a.icone })),
        ]
      : role === "ADMIN"
      ? ITEMS_ADMIN
      : ITEMS_COORDENACAO;

  return (
    <aside className="w-[230px] flex-shrink-0 bg-ink text-paper p-[18px] flex flex-col sticky top-0 h-screen">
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
        {items.map((item) => {
          const active =
            item.href === "/gestao"
              ? pathname === "/gestao"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-[10px] text-sm font-semibold transition-colors ${
                active
                  ? "bg-yellow text-yellow-ink font-extrabold"
                  : "text-paper/65 hover:bg-white/5 hover:text-paper"
              }`}
            >
              <span>
                <span className="flex items-center gap-2.5"><Icone nome={item.icon} className="w-[18px] h-[18px]" />{item.label}</span>
              </span>
              {((item.href === "/gestao/inscricoes" && pendentesCount > 0) ||
                (item.href === "/gestao/solicitacoes" && solicitacoesPendentesCount > 0)) && (
                <span
                  className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-full ${
                    active ? "bg-yellow-ink text-yellow" : "bg-star text-white"
                  }`}
                >
                  {item.href === "/gestao/inscricoes" ? pendentesCount : solicitacoesPendentesCount}
                </span>
              )}
            </Link>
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
