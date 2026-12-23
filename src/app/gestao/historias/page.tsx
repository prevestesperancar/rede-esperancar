import { redirect } from "next/navigation";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { AbrirNovoForm } from "@/components/gestao/AbrirNovoForm";
import { auth } from "@/lib/auth";
import { getDepoimentosDoNucleo, getNucleoNome } from "@/lib/queries/gestao";
import { apagarDepoimento } from "@/actions/gestao";
import { NovoDepoimentoForm } from "@/components/gestao/NovoDepoimentoForm";
import { ApagarItemButton } from "@/components/gestao/ApagarItemButton";

export default async function GestaoHistoriasPage() {
  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");

  const [depoimentos, nucleoNome] = await Promise.all([
    getDepoimentosDoNucleo(session.user.nucleoId),
    getNucleoNome(session.user.nucleoId),
  ]);

  return (
    <div>
      <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
        <div>
          <CabecalhoNucleo nome={nucleoNome} />
          <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight">Histórias da rede</h1>
          <p className="text-sm text-ink-soft mt-1">
            Aparecem na página inicial do site e na página do {nucleoNome}.
          </p>
        </div>
      </div>

      <AbrirNovoForm rotulo="Nova história"><NovoDepoimentoForm  /></AbrirNovoForm>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
        {depoimentos.map((d) => (
          <div key={d.id} className="bg-surface border border-border rounded-[18px] p-4">
            <div className="flex items-center gap-2.5 mb-2.5">
              <div className="w-9 h-9 rounded-full overflow-hidden bg-ink text-paper flex items-center justify-center font-display text-xs flex-shrink-0">
                {d.fotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={d.fotoUrl} alt={d.nome} className="w-full h-full object-cover" />
                ) : (
                  d.nome.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase()
                )}
              </div>
              <div>
                <div className="font-extrabold text-sm">{d.nome}</div>
                <div className="text-xs text-ink-faint">
                  {[d.curso, d.universidade].filter(Boolean).join(" · ")}
                </div>
              </div>
            </div>
            <p className="text-sm text-ink-soft">&ldquo;{d.quote}&rdquo;</p>
            <details className="mt-3 border-t border-border pt-3">
              <summary className="cursor-pointer list-none text-xs font-bold text-terracotta">Editar história</summary>
              <NovoDepoimentoForm historia={{ id: d.id, nome: d.nome, curso: d.curso, universidade: d.universidade, quote: d.quote, fotoUrl: d.fotoUrl }} />
              <div className="mt-3 text-right">
                <ApagarItemButton
                  id={d.id}
                  action={apagarDepoimento}
                  confirmMessage="Apagar esta história? Ela sai do site na hora."
                  label="Apagar história"
                />
              </div>
            </details>
          </div>
        ))}
        {depoimentos.length === 0 && (
          <p className="text-sm text-ink-faint">Nenhuma história cadastrada ainda.</p>
        )}
      </div>
    </div>
  );
}
