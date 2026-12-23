import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AtualizarNaHora } from "@/components/presenca/AtualizarNaHora";
import { AvisosDoCelular } from "@/components/presenca/AvisosDoCelular";
import { Camera } from "@/components/presenca/Camera";
import { PedirAutorizacao, RetirarAutorizacao } from "@/components/presenca/Autorizacao";
import { situacaoDoEstudante } from "@/lib/presenca-servidor";
import { chavesPush } from "@/lib/push";

export default async function PresencaPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const s = await situacaoDoEstudante(session.user.id);
  if (!s) redirect("/aluno");

  const recado =
    s.feitaEm || s.presente === true ? "Sua presença de hoje já está registrada."
    : s.estado === "antes" ? `Hoje a presença abre às ${s.inicio} e fica aberta até ${s.fim}. Esta página muda sozinha.`
    : s.estado === "encerrada" ? `A presença de hoje encerrou às ${s.fim}. Se você está na aula, fale com a coordenação.`
    : s.estado === "sem-aula" ? "Hoje sua turma não tem presença com foto." : null;

  return (
    <div>
      <AtualizarNaHora inicio={s.inicio} fim={s.fim} />
      <span aria-hidden="true" className="block h-1.5 w-12 rounded-full bg-yellow mb-4" />
      <h1 className="font-display text-3xl leading-none mb-1.5">Presença com foto</h1>
      <p className="text-sm font-semibold text-ink-soft mb-6">{s.turma.nome}</p>
      {!s.autorizado ? <PedirAutorizacao texto={s.texto} /> : (
        <>
          {recado ? <p className="rounded-[18px] bg-surface border border-border p-5 font-bold mb-5">{recado}</p> : <Camera fim={s.fim!} />}
          {recado && <AvisosDoCelular chave={chavesPush().publica} />}
          <RetirarAutorizacao texto={s.texto} />
        </>
      )}
    </div>
  );
}
