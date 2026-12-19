import { redirect } from "next/navigation";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { AbrirNovoForm } from "@/components/gestao/AbrirNovoForm";
import { auth } from "@/lib/auth";
import { getAvisosDoNucleo, getTurmasDoNucleo, getNucleoNome } from "@/lib/queries/gestao";
import { NovoAvisoForm } from "@/components/gestao/NovoAvisoForm";
import { ApagarAvisoButton } from "@/components/gestao/ApagarAvisoButton";

export default async function GestaoAvisosPage() {
  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");

  const [avisos, turmas, nucleoNome] = await Promise.all([
    getAvisosDoNucleo(session.user.nucleoId),
    getTurmasDoNucleo(session.user.nucleoId),
    getNucleoNome(session.user.nucleoId),
  ]);

  return (
    <div>
      <div className="flex items-start justify-between mb-7 gap-4 flex-wrap">
        <div>
          <CabecalhoNucleo nome={nucleoNome} />
          <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight">Avisos</h1>
        </div>
      </div>

      <AbrirNovoForm rotulo="Novo aviso"><NovoAvisoForm turmas={turmas.map((t) => ({ id: t.id, nome: t.nome }))} /></AbrirNovoForm>

      <div className="bg-surface border border-border rounded-[18px] p-5">
        {avisos.map((a) => (
          <div key={a.id} className="flex items-start gap-2.5 py-3 border-b border-border last:border-b-0">
            <div className="w-1.5 h-1.5 rounded-full bg-terracotta mt-1.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-sm">
                <b>{a.titulo}</b> — {a.corpo}
              </div>
              <div className="text-[11px] text-ink-faint font-mono mt-0.5">
                {a.createdAt.toLocaleDateString("pt-BR")}
                {a.turma ? ` · ${a.turma.nome}` : ""}
              </div>
            </div>
            <ApagarAvisoButton avisoId={a.id} />
          </div>
        ))}
        {avisos.length === 0 && (
          <p className="text-sm text-ink-faint">Nenhum aviso ainda.</p>
        )}
      </div>
    </div>
  );
}
