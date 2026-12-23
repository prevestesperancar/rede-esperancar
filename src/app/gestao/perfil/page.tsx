import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logout } from "@/actions/auth";
import { EditarPerfilForm } from "@/components/common/EditarPerfilForm";
import { AlterarSenhaForm } from "@/components/common/AlterarSenhaForm";
import { CapaNucleoForm } from "@/components/gestao/CapaNucleoForm";
import { InstagramNucleoForm } from "@/components/gestao/InstagramNucleoForm";
import { GoogleSheetsNucleoForm } from "@/components/gestao/GoogleSheetsNucleoForm";
import { PastaDriveNucleoForm } from "@/components/gestao/PastaDriveNucleoForm";
import { LinksAgendamentoForm } from "@/components/gestao/LinksAgendamentoForm";

export default async function GestaoPerfilPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/login");

  const nucleo = user.nucleoId
    ? await prisma.nucleo.findUnique({ where: { id: user.nucleoId } })
    : null;

  const podeEditarNucleo = user.role === "COORDENACAO" || user.role === "ADMIN";
  const links =
    nucleo && podeEditarNucleo
      ? await prisma.nucleo.findUnique({
          where: { id: nucleo.id },
          select: {
            googleSheetsUrl: true,
            linkMonitoriaProfessor: true,
            linkApoioPsicossocial: true,
            // A pasta do Drive é só da coordenação: nem o admin recebe o link.
            pastaDriveUrl: user.role === "COORDENACAO",
          },
        })
      : null;

  return (
    <div className="max-w-lg">
      <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight mb-1">Meu perfil</h1>
      <p className="text-sm text-ink-soft mb-7">
        {user.email} · {user.role === "COORDENACAO" ? "Coordenação" : user.role === "APOIO_PEDAGOGICO" ? "Apoio pedagógico" : user.role === "MONITOR" ? "Monitoria" : user.role}
      </p>

      <div className="bg-surface border border-border rounded-[18px] p-5 mb-4">
        <div className="font-extrabold text-sm mb-3">Editar dados</div>
        <EditarPerfilForm
          nome={user.nome}
          telefone={user.telefone}
          email={user.email}
          fotoUrl={user.fotoUrl}
        />
      </div>

      <div className="bg-surface border border-border rounded-[18px] p-5 mb-6">
        <div className="font-extrabold text-sm mb-3">Alterar senha</div>
        <AlterarSenhaForm />
      </div>

      {nucleo && links && (
        <>
          <div className="bg-surface border border-border rounded-[18px] p-5 mb-4">
            <div className="font-extrabold text-sm mb-3">Foto de capa do núcleo</div>
            <CapaNucleoForm fotoUrl={nucleo.fotoUrl} />
          </div>

          <div className="bg-surface border border-border rounded-[18px] p-5 mb-4">
            <div className="font-extrabold text-sm mb-3">Instagram do núcleo</div>
            <InstagramNucleoForm instagram={nucleo.instagram} />
          </div>

          {user.role === "COORDENACAO" && (
            <div className="bg-surface border border-border rounded-[18px] p-5 mb-4">
              <div className="font-extrabold text-sm mb-3">Pasta do Google Drive</div>
              <p className="text-xs text-ink-faint mb-3">
                Só a coordenação deste núcleo vê este link. Não o divulgue: quem tiver o link consegue abrir a pasta.
              </p>
              <PastaDriveNucleoForm pastaDriveUrl={links.pastaDriveUrl} />
            </div>
          )}

          <div className="bg-surface border border-border rounded-[18px] p-5 mb-6">
            <div className="font-extrabold text-sm mb-3">Planilha do Google Sheets</div>
            <p className="text-xs text-ink-faint mb-3">
              Cole aqui o link normal de compartilhamento da planilha (visível só para quem você
              compartilhar) — é só uma referência para a equipe consultar. Não publique a
              planilha na web: ela tem CPF, RG e dados bancários. Para importar os alunos para o
              sistema, use "Importar alunos de um arquivo CSV" em Estudantes.
            </p>
            <GoogleSheetsNucleoForm googleSheetsUrl={links.googleSheetsUrl} />
          </div>

          <div className="bg-surface border border-border rounded-[18px] p-5 mb-6">
            <div className="font-extrabold text-sm mb-3">
              Links de videochamada para agendamentos
            </div>
            <p className="text-xs text-ink-faint mb-3">
              Usados quando um estudante confirma uma monitoria com professor ou uma conversa com
              o apoio psicossocial deste núcleo.
            </p>
            <LinksAgendamentoForm
              linkMonitoriaProfessor={links.linkMonitoriaProfessor}
              linkApoioPsicossocial={links.linkApoioPsicossocial}
            />
          </div>
        </>
      )}

      <form action={logout}>
        <button
          type="submit"
          className="font-bold text-sm px-5 py-2.5 rounded-full border border-border-strong text-ink-soft"
        >
          Sair
        </button>
      </form>
    </div>
  );
}
