import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getInscricoesPendentes, getNucleoNome } from "@/lib/queries/gestao";
import { getFormularioDetalhe, getFormulariosDeInscricao, getTurmasComVagas, getTurmasDasMatriculas } from "@/lib/queries/formularios";
import { lerCamposSemFormato } from "@/lib/formularios";
import { lerRespostas } from "@/lib/formularios-servidor";
import { conferirCriterios, dadosDaPessoa, idadeEm, lerAviso, situacaoValida, type Candidato } from "@/lib/inscricoes";
import { noBrasil } from "@/lib/presenca";
import { Selecao } from "@/components/inscricoes/Selecao";
import { AprovarRecusarButtons } from "@/components/gestao/AprovarRecusarButtons";

// O envio dos e-mails de aprovação sai desta página.
export const maxDuration = 60;

function idade(dataNascimento: Date | null) {
  if (!dataNascimento) return null;
  const hoje = new Date();
  let anos = hoje.getFullYear() - dataNascimento.getFullYear();
  const m = hoje.getMonth() - dataNascimento.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < dataNascimento.getDate())) anos--;
  return anos;
}

function Campo({ label, valor }: { label: string; valor: string | number | null | undefined }) {
  return (
    <div>
      <div className="font-mono text-[10px] font-bold uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div className="text-sm">{valor === null || valor === undefined || valor === "" ? "—" : valor}</div>
    </div>
  );
}

type Pendentes = Awaited<ReturnType<typeof getInscricoesPendentes>>;

// Quem se cadastrou direto pela página do núcleo no site.
function PeloSite({ pendentes }: { pendentes: Pendentes }) {
  return (
    <div>
      <p className="text-sm text-ink-soft mb-4">
        {pendentes.length} aguardando decisão. São as pessoas que se cadastraram pela página do núcleo no site; ao aprovar, a matrícula na turma é confirmada.
      </p>
      <div className="flex flex-col gap-4">
        {pendentes.map((m) => {
          const e = m.estudante;
          const anos = idade(e.dataNascimento);
          return (
            <div
              key={m.id}
              className="bg-surface border border-border rounded-[18px] p-5"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-yellow text-yellow-ink flex items-center justify-center font-display text-sm flex-shrink-0">
                  {e.user.nome.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm truncate">{e.user.nome}</div>
                  <div className="text-xs text-ink-faint">
                    {m.turma.nome} · {m.turma.periodo} · {e.user.email}
                  </div>
                </div>
                <AprovarRecusarButtons matriculaId={m.id} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-4 pt-4 border-t border-border">
                <Campo label="Idade" valor={anos !== null ? `${anos} anos` : null} />
                <Campo label="Telefone" valor={e.user.telefone} />
                <Campo label="Sexo/gênero" valor={e.sexoGenero} />
                <Campo label="Raça/cor" valor={e.racaCor} />
                <Campo label="Bairro" valor={e.bairro} />
                <Campo label="Município" valor={e.municipio} />
                <Campo label="Situação escolar" valor={e.situacaoEscolar} />
                <Campo label="Escola" valor={e.escola} />
                <Campo
                  label="Escola pública?"
                  valor={e.escolaPublica === null ? null : e.escolaPublica ? "Sim" : "Não"}
                />
                <Campo label="Cotista?" valor={e.cotista === null ? null : e.cotista ? "Sim" : "Não"} />
                <Campo
                  label="Já fez Enem/vestibular?"
                  valor={e.jaFezEnem === null ? null : e.jaFezEnem ? "Sim" : "Não"}
                />
                <Campo label="Curso desejado" valor={e.cursoDesejado} />
                <Campo label="Universidade desejada" valor={e.universidadeDesejada} />
                <Campo label="Provas que vai fazer" valor={e.provasQueVaiFazer} />
                <Campo label="Renda familiar" valor={e.rendaFamiliar} />
                <Campo label="Pessoas em casa" valor={e.pessoasEmCasa} />
                <Campo label="Trabalha?" valor={e.trabalha === null ? null : e.trabalha ? "Sim" : "Não"} />
                <Campo
                  label="Disponibilidade sábado?"
                  valor={
                    e.disponibilidadeSabado === null
                      ? null
                      : e.disponibilidadeSabado
                      ? "Sim"
                      : "Não"
                  }
                />
              </div>
              {e.motivacao && (
                <div className="mt-3.5 pt-3.5 border-t border-border">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wide text-ink-faint mb-1">
                    Motivação
                  </div>
                  <p className="text-sm text-ink-soft">{e.motivacao}</p>
                </div>
              )}
            </div>
          );
        })}
        {pendentes.length === 0 && (
          <div className="bg-surface border border-border rounded-[18px] p-5">
            <p className="text-sm text-ink-faint py-2">
              Nenhuma inscrição pendente. 
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default async function InscricoesPage({ searchParams }: { searchParams: Promise<{ formulario?: string }> }) {
  const [q, session] = await Promise.all([searchParams, auth()]);
  if (!session?.user?.nucleoId) redirect("/login");
  // Dados de quem se inscreveu: só a coordenação e o admin.
  if (!["COORDENACAO", "ADMIN"].includes(session.user.role)) redirect("/gestao");
  const nucleoId = session.user.nucleoId;

  const [pendentes, formularios, nucleo] = await Promise.all([getInscricoesPendentes(nucleoId), getFormulariosDeInscricao(nucleoId), getNucleoNome(nucleoId)]);
  const f = q.formulario === "site" ? undefined : (formularios.find((x) => x.id === q.formulario) ?? formularios[0]);
  const detalhe = f && (await getFormularioDetalhe(f.id, nucleoId));
  const [turmas, matriculas] = await Promise.all([
    f?.inscricao === "ESTUDANTES" ? getTurmasComVagas(nucleoId) : null,
    getTurmasDasMatriculas((detalhe?.respostas ?? []).flatMap((r) => r.matriculaId ?? [])),
  ]);
  const campos = detalhe ? lerCamposSemFormato(detalhe.campos) : [];
  const abertas = new Set(campos.filter((c) => !c.removido && !c.sigiloso && c.tipo !== "arquivo" && c.tipo !== "secao").map((c) => c.id));
  const hoje = noBrasil().dia;
  const candidatos: Candidato[] = (detalhe?.respostas ?? []).map((r) => {
    const dados = lerRespostas(r.respostas);
    const { nascimento, ...pessoa } = dadosDaPessoa(campos, dados);
    return {
      id: r.id, ...pessoa, idade: idadeEm(nascimento, hoje), quando: r.createdAt.toISOString(), avisadaEm: r.avisadaEm?.toISOString() ?? null, turma: matriculas.get(r.matriculaId ?? "") ?? null,
      situacao: situacaoValida(r.situacao) ? r.situacao : "PENDENTE",
      // CPF, conta e anexos não vão para esta lista: só na resposta completa.
      respostas: Object.fromEntries(Object.entries(dados).filter(([id]) => abertas.has(id))) as Candidato["respostas"],
    };
  });
  const aba = (atual: boolean) => `rounded-full px-4 py-2 text-sm font-bold ${atual ? "bg-yellow text-yellow-ink" : "bg-surface border border-border text-ink-soft hover:text-ink"}`;

  return (
    <div>
      <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight mb-5">Inscrições</h1>
      <nav aria-label="Origem das inscrições" className="flex flex-wrap gap-2 mb-6">
        {formularios.map((x) => <Link key={x.id} href={`/gestao/inscricoes?formulario=${x.id}`} aria-current={f?.id === x.id ? "page" : undefined} className={aba(f?.id === x.id)}>{x.titulo} ({x._count.respostas})</Link>)}
        <Link href="/gestao/inscricoes?formulario=site" aria-current={f ? undefined : "page"} className={aba(!f)}>Cadastro pelo site ({pendentes.length})</Link>
      </nav>
      {f && detalhe ? (
        <Selecao key={f.id} formularioId={f.id} nucleo={nucleo ?? "Rede Esperançar"} turmas={turmas} campos={campos} candidatos={candidatos} criteriosIniciais={conferirCriterios(detalhe.criterios, campos)} aviso={lerAviso(detalhe.aviso)} />
      ) : (
        <>
          {formularios.length === 0 && <p className="bg-surface border border-border rounded-[14px] p-4 text-sm text-ink-soft mb-5">Para receber inscrições por formulário, crie um modelo de inscrição em <Link href="/gestao/formularios" className="font-bold text-terracotta">Formulários</Link>.</p>}
          <PeloSite pendentes={pendentes} />
        </>
      )}
    </div>
  );
}
