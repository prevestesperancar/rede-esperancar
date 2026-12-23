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

  const { atual } = s;
  const recado = !atual
    ? "Hoje sua turma não tem presença com foto."
    : atual.feita
      ? `Sua presença da ${atual.nome} já está registrada.`
      : atual.estado === "antes"
        ? `A presença da ${atual.nome} abre às ${atual.inicio} e fecha às ${atual.fim}. Esta página muda sozinha.`
        : atual.estado === "encerrada"
          ? `A presença da ${atual.nome} encerrou às ${atual.fim}. Se você está na aula, fale com seu professor ou com a coordenação.`
          : null;
  const situacao = (p: (typeof s.periodos)[number]) => (p.feita ? "Registrada" : p.estado === "aberta" ? "Aberta agora" : p.estado === "antes" ? "Ainda não abriu" : "Sem registro");

  return (
    <div>
      <AtualizarNaHora horas={s.periodos.flatMap((p) => [p.inicio, p.fim]).join(",")} />
      <span aria-hidden="true" className="block h-1.5 w-12 rounded-full bg-yellow mb-4" />
      <h1 className="font-display text-3xl leading-none mb-1.5">Presença com foto</h1>
      <p className="text-sm font-semibold text-ink-soft mb-6">{s.turma.nome}</p>
      {!s.autorizado ? <PedirAutorizacao texto={s.texto} /> : (
        <>
          {recado ? <p className="rounded-[18px] bg-surface border border-border p-5 font-bold mb-5">{recado}</p> : <Camera key={atual!.id} periodo={atual!.nome} fim={atual!.fim} />}
          {s.periodos.length > 1 && (
            <ul className="rounded-[18px] bg-surface border border-border px-5 mb-5 text-sm">
              {s.periodos.map((p) => (
                <li key={p.chave} className="flex justify-between gap-3 py-3 border-b border-border last:border-b-0">
                  <span className="font-bold first-letter:uppercase">{p.nome}, {p.inicio} às {p.fim}</span>
                  <span className={p.feita ? "font-bold text-teal" : "text-ink-soft"}>{situacao(p)}</span>
                </li>
              ))}
            </ul>
          )}
          {recado && <AvisosDoCelular chave={chavesPush().publica} />}
          <RetirarAutorizacao texto={s.texto} />
        </>
      )}
    </div>
  );
}
