import { redirect } from "next/navigation";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { AbrirNovoForm } from "@/components/gestao/AbrirNovoForm";
import { auth } from "@/lib/auth";
import { exigirAreaNaPagina } from "@/lib/acesso-pedagogico";
import { getAvisosDoNucleo, getTurmasDoNucleo, getNucleoNome } from "@/lib/queries/gestao";
import { NovoAvisoForm } from "@/components/gestao/NovoAvisoForm";
import { ApagarAvisoButton } from "@/components/gestao/ApagarAvisoButton";

export default async function GestaoAvisosPage() {
  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");
  await exigirAreaNaPagina(session.user, "avisos");

  const [avisos, turmas, nucleoNome] = await Promise.all([
    getAvisosDoNucleo(session.user.nucleoId),
    getTurmasDoNucleo(session.user.nucleoId),
    getNucleoNome(session.user.nucleoId),
  ]);

  return (
    <div>
      <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
        <div>
          <CabecalhoNucleo nome={nucleoNome} />
          <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight">Avisos</h1>
        </div>
      </div>

      <AbrirNovoForm rotulo="Novo aviso"><NovoAvisoForm turmas={turmas.map((t) => ({ id: t.id, nome: t.nome }))} /></AbrirNovoForm>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {avisos.map((a, i) => (
          <div
            key={a.id}
            className={`relative flex flex-col gap-2 p-5 pb-4 min-h-[170px] shadow-[0_8px_18px_-10px_rgba(15,27,33,0.45)] ${
              ["bg-yellow", "bg-[#FDE68A]", "bg-[#FBCFE8]", "bg-[#BAE6FD]"][i % 4]
            } ${i % 2 ? "rotate-[0.6deg]" : "-rotate-[0.6deg]"}`}
          >
            <span aria-hidden="true" className="absolute -top-2 left-1/2 -translate-x-1/2 w-16 h-4 rounded-sm bg-ink/10" />
            <div className="font-display text-lg leading-tight text-ink">{a.titulo}</div>
            <p className="text-sm text-ink/85 whitespace-pre-line flex-1">{a.corpo}</p>
            <div className="flex items-end justify-between gap-2 pt-2 border-t border-ink/15">
              <div className="font-mono text-[11px] text-ink/70">
                {a.createdAt.toLocaleDateString("pt-BR")}
                {a.turma ? ` · ${a.turma.nome}` : ""}
              </div>
              {(session.user.role !== "APOIO_PEDAGOGICO" || a.criadoPorId === session.user.id) && <ApagarAvisoButton avisoId={a.id} />}
            </div>
          </div>
        ))}
      </div>
      {avisos.length === 0 && (
        <p className="text-sm text-ink-faint">Nenhum aviso ainda.</p>
      )}
    </div>
  );
}
