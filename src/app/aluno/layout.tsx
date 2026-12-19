import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { BottomNav } from "@/components/aluno/BottomNav";
import { NotificationBell } from "@/components/common/NotificationBell";
import { getNotificacoesDoUsuario, getContagemNaoLidas } from "@/lib/queries/notificacoes";

export default async function AlunoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [notificacoes, naoLidas] = await Promise.all([
    getNotificacoesDoUsuario(session.user.id),
    getContagemNaoLidas(session.user.id),
  ]);

  return (
    <div className="min-h-screen bg-paper pb-24">
      <div className="max-w-md md:max-w-3xl lg:max-w-5xl mx-auto px-5 pt-6">
        <div className="flex items-center justify-between mb-8">
          <Link href="/aluno" className="flex items-center">
            <Image src="/images/logo-rede.png" alt="Rede Esperançar" width={160} height={80} className="h-9 w-auto" />
          </Link>
          <NotificationBell notificacoes={notificacoes} naoLidas={naoLidas} />
        </div>
        {children}
      </div>
      <BottomNav />
    </div>
  );
}
