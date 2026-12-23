import { prisma } from "@/lib/prisma";
import { textoAtual } from "@/lib/presenca-servidor";
import { TextoAutorizacaoForm } from "@/components/presenca/TextoAutorizacaoForm";

export default async function AdminPresencaPage() {
  const texto = await textoAtual();
  const autorizados = texto ? await prisma.autorizacaoFoto.count({ where: { textoId: texto.id, revogadaEm: null } }) : 0;
  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-2xl mb-1">Presença com foto</h1>
      <p className="text-sm text-ink-soft mb-6">
        Cole aqui o texto de autorização já aprovado pela rede. Cada estudante lê e autoriza antes da primeira foto. Sem o texto, nenhuma coordenação consegue ligar a presença com foto.
      </p>
      {texto && <p className="text-sm font-bold mb-4">Em uso desde {texto.createdAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}. Autorizações: {autorizados}.</p>}
      <TextoAutorizacaoForm inicial={texto?.texto ?? ""} />
    </div>
  );
}
