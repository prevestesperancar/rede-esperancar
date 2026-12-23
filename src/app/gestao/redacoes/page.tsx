import Link from "next/link";
import { AbrirNovoForm } from "@/components/gestao/AbrirNovoForm";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { exigirAreaNaPagina } from "@/lib/acesso-pedagogico";
import { prisma } from "@/lib/prisma";
import { getTodosTemas, getRedacoesPendentes, getRedacoesCorrigidas } from "@/lib/queries/redacao";
import { NovoTemaRedacaoForm } from "@/components/gestao/NovoTemaRedacaoForm";
import { AlternarTemaAtivoButton } from "@/components/gestao/AlternarTemaAtivoButton";
import { ApagarTemaButton } from "@/components/gestao/ApagarTemaButton";
import { ehProfessorDeRedacao } from "@/lib/redacao-professor";

const GESTAO_ROLES = ["PROFESSOR", "COORDENACAO", "APOIO_PEDAGOGICO", "ADMIN"];

export default async function GestaoRedacoesPage() {
  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");
  await exigirAreaNaPagina(session.user, "redacao");
  if (!GESTAO_ROLES.includes(session.user.role)) redirect("/gestao");

  if (session.user.role === "PROFESSOR") {
    const usuario = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { materia: true },
    });
    if (!ehProfessorDeRedacao(usuario?.materia ?? null)) redirect("/gestao");
  }

  // O apoio pedagógico só acompanha: não cria tema nem corrige.
  const pedagogico = session.user.role === "APOIO_PEDAGOGICO";

  const [temas, pendentes, corrigidas] = await Promise.all([
    getTodosTemas(),
    getRedacoesPendentes(session.user.nucleoId),
    getRedacoesCorrigidas(session.user.nucleoId),
  ]);

  return (
    <div>
      <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight mb-1">Redação</h1>
      <p className="text-sm text-ink-soft mb-6">
        {pedagogico
          ? "Acompanhe os temas, as redações enviadas e as notas."
          : "Crie temas de redação (ENEM ou UERJ) e corrija os textos enviados pelos estudantes."}
      </p>

      {!pedagogico && <AbrirNovoForm rotulo="Novo tema de redação"><NovoTemaRedacaoForm  /></AbrirNovoForm>}

      <div className="bg-surface border border-border rounded-[18px] p-5 mb-6">
        <h3 className="font-extrabold text-[15px] mb-3">Temas cadastrados</h3>
        <div className="flex flex-col gap-2">
          {temas.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3 py-2 border-b border-border last:border-b-0">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase text-terracotta">{t.prova}</span>
                <div className="font-bold text-sm">{t.titulo}</div>
                <div className="text-xs text-ink-faint">
                  {t._count.redacoes} redação(ões) recebida(s)
                  {t.prazoEnvio && ` · prazo: ${t.prazoEnvio.toLocaleDateString("pt-BR")}`}
                </div>
              </div>
              {!pedagogico && <div className="flex items-center gap-2 flex-shrink-0">
                <AlternarTemaAtivoButton temaId={t.id} ativo={t.ativo} />
                <ApagarTemaButton temaId={t.id} />
              </div>}
            </div>
          ))}
          {temas.length === 0 && <p className="text-sm text-ink-faint">Nenhum tema criado ainda.</p>}
        </div>
      </div>

      <div className="bg-surface border border-border rounded-[18px] p-5 mb-6">
        <h3 className="font-extrabold text-[15px] mb-3">
          Redações pendentes de correção
          {pendentes.length > 0 && (
            <span className="ml-2 text-[11px] font-bold uppercase text-terracotta bg-terracotta/10 px-2.5 py-1 rounded-full">
              {pendentes.length}
            </span>
          )}
        </h3>
        <div className="flex flex-col gap-2">
          {pendentes.map((r) => (
            <Link
              key={r.id}
              href={`/gestao/redacoes/${r.id}`}
              className="flex items-center justify-between gap-3 py-2.5 px-3 -mx-1 rounded-xl border-b border-border last:border-b-0 hover:bg-paper"
            >
              <div>
                <div className="font-bold text-sm">{r.estudante.user.nome}</div>
                <div className="text-xs text-ink-faint">
                  {r.tema.prova} · {r.tema.titulo} · {r.createdAt.toLocaleDateString("pt-BR")}
                </div>
              </div>
              <span className="text-xs font-bold text-terracotta">{pedagogico ? "Ver texto →" : "Corrigir →"}</span>
            </Link>
          ))}
          {pendentes.length === 0 && <p className="text-sm text-ink-faint">Nenhuma redação pendente.</p>}
        </div>
      </div>

      <div className="bg-surface border border-border rounded-[18px] p-5">
        <h3 className="font-extrabold text-[15px] mb-3">Últimas corrigidas</h3>
        <div className="flex flex-col gap-2">
          {corrigidas.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 py-2 border-b border-border last:border-b-0">
              <div>
                <div className="font-bold text-sm">{r.estudante.user.nome}</div>
                <div className="text-xs text-ink-faint">{r.tema.prova} · {r.tema.titulo}</div>
                {pedagogico && <Link href={`/gestao/redacoes/${r.id}`} className="text-xs font-bold text-terracotta">Ver correção →</Link>}
              </div>
              <span className="font-mono font-bold text-sm text-teal">{r.notaTotal}</span>
            </div>
          ))}
          {corrigidas.length === 0 && <p className="text-sm text-ink-faint">Nenhuma redação corrigida ainda.</p>}
        </div>
      </div>
    </div>
  );
}
