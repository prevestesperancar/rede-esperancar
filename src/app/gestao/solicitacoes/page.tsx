import { redirect } from "next/navigation";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getSolicitacoesApoioPendentes,
  getSolicitacoesApoioAguardandoEscolha,
  getSolicitacoesApoioConfirmadas,
  getSolicitacoesPendentesDoProfessor,
  getSolicitacoesAguardandoEscolhaDoProfessor,
  getSolicitacoesConfirmadasDoProfessor,
} from "@/lib/queries/agendamento";
import { daMonitoria, nomeCurto } from "@/lib/monitor";
import { getNucleoNome } from "@/lib/queries/gestao";
import { SolicitacoesPendentesCard } from "@/components/gestao/SolicitacoesPendentesCard";
import { SolicitacoesAguardandoEscolhaCard } from "@/components/gestao/SolicitacoesAguardandoEscolhaCard";
import { SolicitacoesConfirmadasCard } from "@/components/gestao/SolicitacoesConfirmadasCard";

const PERMITIDOS = ["APOIO_PSICOSSOCIAL", "PROFESSOR", "MONITOR", "ADMIN"];

export default async function SolicitacoesPage() {
  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");
  if (!PERMITIDOS.includes(session.user.role)) redirect("/gestao");

  const isProfessor = daMonitoria(session.user.role);
  const ehMonitor = session.user.role === "MONITOR";

  const [pendentes, aguardando, confirmadas, nucleoNome, nucleo] = await Promise.all([
    isProfessor
      ? getSolicitacoesPendentesDoProfessor(session.user.id)
      : getSolicitacoesApoioPendentes(session.user.nucleoId),
    isProfessor
      ? getSolicitacoesAguardandoEscolhaDoProfessor(session.user.id)
      : getSolicitacoesApoioAguardandoEscolha(session.user.nucleoId),
    isProfessor
      ? getSolicitacoesConfirmadasDoProfessor(session.user.id)
      : getSolicitacoesApoioConfirmadas(session.user.nucleoId),
    getNucleoNome(session.user.nucleoId),
    prisma.nucleo.findUnique({
      where: { id: session.user.nucleoId },
      select: { linkApoioPsicossocial: true, linkMonitoriaProfessor: true },
    }),
  ]);

  const link = isProfessor ? nucleo?.linkMonitoriaProfessor ?? null : nucleo?.linkApoioPsicossocial ?? null;

  // O monitor vê só o primeiro nome e a inicial; nada além disso sai do servidor.
  const paraTela = <T extends { estudante: { user: { nome: string } } }>(lista: T[]) =>
    lista.map((s) => ({ ...s, estudante: { user: { nome: ehMonitor ? nomeCurto(s.estudante.user.nome) : s.estudante.user.nome } } }));

  return (
    <div>
      <CabecalhoNucleo nome={nucleoNome} />
      <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight mb-6">
        Solicitações de {isProfessor ? "monitoria" : "apoio psicossocial"}
      </h1>

      <SolicitacoesPendentesCard titulo="Aguardando sua resposta" solicitacoes={paraTela(pendentes)} />
      <SolicitacoesAguardandoEscolhaCard
        titulo="Aguardando o estudante escolher um horário"
        solicitacoes={paraTela(aguardando)}
      />
      <SolicitacoesConfirmadasCard
        titulo={isProfessor ? "Monitorias confirmadas" : "Conversas confirmadas"}
        solicitacoes={paraTela(confirmadas)}
        link={link}
      />

      {pendentes.length === 0 && aguardando.length === 0 && confirmadas.length === 0 && (
        <p className="text-sm text-ink-faint">Nenhuma solicitação por enquanto.</p>
      )}
    </div>
  );
}
