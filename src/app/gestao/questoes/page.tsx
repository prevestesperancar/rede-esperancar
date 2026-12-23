import { redirect } from "next/navigation";
import { AbrirNovoForm } from "@/components/gestao/AbrirNovoForm";
import { auth } from "@/lib/auth";
import { exigirAreaNaPagina } from "@/lib/acesso-pedagogico";
import { getTodasQuestoes, getTodasDisciplinas } from "@/lib/queries/banco";
import { getDisciplinasDoProfessor } from "@/lib/queries/gestao";
import { NovaQuestaoForm } from "@/components/gestao/NovaQuestaoForm";
import { QuestaoDaListaComEdicao } from "@/components/gestao/QuestaoDaListaComEdicao";

export default async function GestaoQuestoesPage({
  searchParams,
}: {
  searchParams: Promise<{ prova?: string; materia?: string }>;
}) {
  const session = await auth();
  if (!session?.user || session.user.role === "APOIO_PSICOSSOCIAL") redirect("/gestao");
  await exigirAreaNaPagina(session.user, "questoes");

  const { prova, materia } = await searchParams;

  const [todasQuestoes, todasDisciplinas, disciplinasDoProfessor] = await Promise.all([
    getTodasQuestoes(),
    getTodasDisciplinas(),
    session.user.role === "PROFESSOR" ? getDisciplinasDoProfessor(session.user.id) : Promise.resolve(null),
  ]);

  // Professor só vê/cadastra questões das próprias disciplinas.
  const disciplinas = disciplinasDoProfessor ?? todasDisciplinas;
  const materiasPermitidas = disciplinasDoProfessor ? new Set(disciplinasDoProfessor.map((d) => d.nome)) : null;

  const questoes = todasQuestoes.filter((q) => {
    if (materiasPermitidas && !materiasPermitidas.has(q.materia)) return false;
    if (prova && q.prova !== prova) return false;
    if (materia && q.materia !== materia) return false;
    return true;
  });

  return (
    <div>
      <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight mb-1">Banco de questões</h1>
      <p className="text-sm text-ink-soft mb-7">
        Questões de múltipla escolha (ENEM/UERJ) usadas no simulado dinâmico do portal do aluno.
        {disciplinasDoProfessor
          ? " Mostrando só as questões das suas disciplinas."
          : " Essas questões são compartilhadas entre todos os núcleos."}
      </p>

      <AbrirNovoForm rotulo="Nova questão"><NovaQuestaoForm disciplinas={disciplinas} /></AbrirNovoForm>

      <form className="flex flex-wrap gap-2.5 mb-4">
        <select
          name="prova"
          defaultValue={prova ?? ""}
          className="rounded-full border border-border-strong px-4 py-2.5 text-sm outline-none focus:border-ink bg-surface"
        >
          <option value="">Todas as provas</option>
          <option value="ENEM">ENEM</option>
          <option value="UERJ">UERJ</option>
        </select>
        <select
          name="materia"
          defaultValue={materia ?? ""}
          className="rounded-full border border-border-strong px-4 py-2.5 text-sm outline-none focus:border-ink bg-surface"
        >
          <option value="">Todas as matérias</option>
          {disciplinas.map((d) => (
            <option key={d.id} value={d.nome}>
              {d.nome}
            </option>
          ))}
        </select>
        <button type="submit" className="font-extrabold text-sm px-5 py-2.5 rounded-full bg-yellow text-yellow-ink">
          Filtrar
        </button>
      </form>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {questoes.map((q) => (
          <QuestaoDaListaComEdicao key={q.id} questao={q} disciplinas={disciplinas} podeApagar={session.user.role !== "APOIO_PEDAGOGICO"} />
        ))}
      </div>
      {questoes.length === 0 && (
        <p className="text-sm text-ink-faint">Nenhuma questão encontrada.</p>
      )}
    </div>
  );
}
