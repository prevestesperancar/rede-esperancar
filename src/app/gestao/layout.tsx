import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { driveLigado } from "@/lib/drive-armazem";
import { daMonitoria } from "@/lib/monitor";
import { Sidebar } from "@/components/gestao/Sidebar";
import { PrimeiroAcessoForm } from "@/components/gestao/PrimeiroAcessoForm";
import { getNotificacoesDoUsuario, getContagemNaoLidas } from "@/lib/queries/notificacoes";
import { getContagemApoioPendentes, getContagemMonitoriaPendentes } from "@/lib/queries/agendamento";

export default async function GestaoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "ADMIN" && !session.user.nucleoId) redirect("/");

  const [nucleo, pendentesCount, usuario] = session.user.nucleoId
    ? await Promise.all([
        prisma.nucleo.findUnique({ where: { id: session.user.nucleoId } }),
        Promise.all([
          prisma.matricula.count({ where: { status: "PENDENTE", turma: { nucleoId: session.user.nucleoId } } }),
          prisma.formularioResposta.count({ where: { situacao: "PENDENTE", formulario: { nucleoId: session.user.nucleoId, inscricao: { not: null } } } }),
        ]).then(([site, formularios]) => site + formularios),
        prisma.user.findUnique({ where: { id: session.user.id }, select: { fotoUrl: true, materia: true, onboardingConcluido: true, areasPedagogicas: true } }),
      ])
    : [null, 0, await prisma.user.findUnique({ where: { id: session.user.id }, select: { fotoUrl: true, materia: true, onboardingConcluido: true, areasPedagogicas: true } })];

  if (session.user.role !== "ADMIN" && !nucleo) redirect("/");

  // Os links internos só são buscados para a coordenação que ainda vai preencher o primeiro acesso.
  const linksPrimeiroAcesso =
    session.user.role === "COORDENACAO" && nucleo && usuario && !usuario.onboardingConcluido
      ? await prisma.nucleo.findUnique({
          where: { id: nucleo.id },
          select: { pastaDriveUrl: true, googleSheetsUrl: true, instagram: true },
        })
      : null;

  const [notificacoes, naoLidas, solicitacoesPendentesCount, drive] = await Promise.all([
    getNotificacoesDoUsuario(session.user.id),
    getContagemNaoLidas(session.user.id),
    session.user.role === "APOIO_PSICOSSOCIAL" && session.user.nucleoId
      ? getContagemApoioPendentes(session.user.nucleoId)
      : daMonitoria(session.user.role)
      ? getContagemMonitoriaPendentes(session.user.id)
      : Promise.resolve(0),
    session.user.nucleoId ? driveLigado() : false,
  ]);

  return (
    <div className="flex min-h-screen">
      <Sidebar
        userName={session.user.name ?? ""}
        nucleoNome={nucleo?.nome ?? "Admin"}
        pendentesCount={pendentesCount}
        solicitacoesPendentesCount={solicitacoesPendentesCount}
        role={session.user.role}
        drive={drive}
        areasPedagogicas={usuario?.areasPedagogicas ?? []}
        materia={usuario?.materia ?? null}
        fotoUrl={usuario?.fotoUrl ?? null}
        notificacoes={notificacoes}
        naoLidas={naoLidas}
      />
      <main className="flex-1 min-w-0 p-9">
        {linksPrimeiroAcesso ? (
          <PrimeiroAcessoForm
            nucleoNome={nucleo?.nome ?? ""}
            iniciais={{
              pastaDriveUrl: linksPrimeiroAcesso.pastaDriveUrl ?? "",
              googleSheetsUrl: linksPrimeiroAcesso.googleSheetsUrl ?? "",
              instagram: linksPrimeiroAcesso.instagram ?? "",
            }}
          />
        ) : (
          children
        )}
      </main>
    </div>
  );
}
