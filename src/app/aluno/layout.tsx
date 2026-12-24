import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Porta } from "@/components/vestibular/Porta";
import { vestibularDoEstudante } from "@/lib/vestibular-servidor";
import { BottomNav } from "@/components/aluno/BottomNav";
import { NotificationBell } from "@/components/common/NotificationBell";
import { getNotificacoesDoUsuario, getContagemNaoLidas } from "@/lib/queries/notificacoes";

// Permite colocar o portal na tela de início do celular (no iPhone, é o que libera os avisos).
export const metadata: Metadata = {
  manifest: "/estudante.webmanifest",
  appleWebApp: { capable: true, title: "Esperançar", statusBarStyle: "default" },
  icons: { apple: "/icone-192.png" },
};

export default async function AlunoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [notificacoes, naoLidas, vestibular] = await Promise.all([
    getNotificacoesDoUsuario(session.user.id),
    getContagemNaoLidas(session.user.id),
    vestibularDoEstudante(session.user.id),
  ]);

  const bloqueado = !!vestibular?.pendentes.length;

  return (
    <div className="min-h-screen bg-paper pb-24">
      <div className="max-w-md mx-auto px-5 pt-6">
        <div className="flex items-center justify-between mb-8">
          <Link href="/aluno" className="flex items-center">
            <Image src="/images/logo-rede.png" alt="Rede Esperançar" width={160} height={80} className="h-9 w-auto" />
          </Link>
          {!bloqueado && <NotificationBell notificacoes={notificacoes} naoLidas={naoLidas} />}
        </div>
        {bloqueado ? <Porta pendentes={vestibular.pendentes} respostas={vestibular.respostas} direito={vestibular.direito} hoje={vestibular.hoje} /> : children}
      </div>
      {!bloqueado && <BottomNav />}
    </div>
  );
}
