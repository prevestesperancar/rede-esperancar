import { CONTROLE_BOTAO } from "@/components/gestao/controles";
import Link from "next/link";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { exigirAreaNaPagina } from "@/lib/acesso-pedagogico";
import { getEstudantesDoNucleo, getNucleoInfo, getNucleoNome, getTurmasDoNucleo } from "@/lib/queries/gestao";
import { ListaEstudantesPedagogico } from "@/components/gestao/EstudantesPedagogico";
import { AbrirNovoForm } from "@/components/gestao/AbrirNovoForm";
import { ImportarPlanilhaForm } from "@/components/gestao/ImportarPlanilhaForm";
import { FiltroStatusEstudantes } from "@/components/gestao/FiltroStatusEstudantes";
import { formatarCodigoEstudante } from "@/lib/codigo-estudante";
import { FiltroTurmaEstudantes } from "@/components/gestao/FiltroTurmaEstudantes";
import { FiltroBolsistaEstudantes } from "@/components/gestao/FiltroBolsistaEstudantes";
import { ExportarPresencaButton } from "@/components/gestao/ExportarPresencaButton";

const STATUS_LABEL: Record<string, string> = {
  EM_AVALIACAO: "Em avaliação",
  PRESENTE: "Ativo",
  FALTANTE: "Faltante",
  DESISTENTE: "Desistente",
  TRANSFERIDO: "Transferido",
};

function whatsappLink(telefone: string | null) {
  if (!telefone) return null;
  const numero = telefone.replace(/\D/g, "");
  if (!numero) return null;
  return `https://wa.me/${numero.startsWith("55") ? numero : `55${numero}`}`;
}

const STATUS_TONE: Record<string, string> = {
  EM_AVALIACAO: "bg-terracotta/10 text-terracotta",
  PRESENTE: "bg-teal/10 text-teal",
  FALTANTE: "bg-yellow/20 text-yellow-ink",
  DESISTENTE: "bg-ink-faint/10 text-ink-faint",
  TRANSFERIDO: "bg-ink-faint/10 text-ink-faint",
};

export default async function EstudantesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; bolsista?: string; busca?: string; arquivo?: string; turma?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");
  await exigirAreaNaPagina(session.user, "estudantes");

  const { status, bolsista, busca, arquivo, turma: turmaId } = await searchParams;
  const verArquivados = arquivo === "1";
  const somenteLeitura = session.user.role === "PROFESSOR";

  if (session.user.role === "APOIO_PEDAGOGICO") {
    const [turmasDoNucleo, nucleo] = await Promise.all([
      getTurmasDoNucleo(session.user.nucleoId),
      getNucleoNome(session.user.nucleoId),
    ]);
    return (
      <ListaEstudantesPedagogico
        nucleoId={session.user.nucleoId}
        nucleoNome={nucleo}
        turmas={turmasDoNucleo.map((t) => ({ id: t.id, nome: t.nome, periodo: t.periodo }))}
        turmaId={turmaId}
        busca={busca}
      />
    );
  }

  const [matriculas, nucleoInfo, turmas] = await Promise.all([
    getEstudantesDoNucleo(session.user.nucleoId, status, bolsista, verArquivados, turmaId),
    getNucleoInfo(session.user.nucleoId),
    getTurmasDoNucleo(session.user.nucleoId),
  ]);
  const nucleoNome = nucleoInfo?.nome ?? "";
  const termo = (busca ?? "").trim().toLowerCase();
  const matriculasFiltradas = termo
    ? matriculas.filter(
        (m) =>
          m.estudante.user.nome.toLowerCase().includes(termo) ||
          formatarCodigoEstudante(m.estudante.codigo).toLowerCase().includes(termo)
      )
    : matriculas;

  if (somenteLeitura) {
    return (
      <div>
        <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
          <div>
            <CabecalhoNucleo nome={nucleoNome} />
            <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight">Estudantes</h1>
          </div>
          <ExportarPresencaButton turmaAtual={turmaId} />
        </div>

        <div className="bg-surface border border-border rounded-[18px] p-5">
          {matriculasFiltradas.map((m) => (
            <div
              key={m.id}
              className="grid sm:grid-cols-3 gap-2 py-3 border-b border-border last:border-b-0"
            >
              <div className="font-bold text-sm">{m.estudante.user.nome}</div>
              <div className="text-sm text-ink-soft flex flex-col gap-0.5">
                <span>{m.estudante.user.email}</span>
                {whatsappLink(m.estudante.user.telefone) && (
                  <a
                    href={whatsappLink(m.estudante.user.telefone)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-teal font-semibold text-xs"
                  >
                    WhatsApp →
                  </a>
                )}
              </div>
              <div className="text-sm text-ink-faint">
                {m.estudante.cursoDesejado ?? "Curso não informado"}
              </div>
            </div>
          ))}
          {matriculas.length === 0 && (
            <p className="text-sm text-ink-faint py-2">
              Nenhum estudante matriculado ainda.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-end justify-between mb-4 gap-4 flex-wrap">
        <div>
          <CabecalhoNucleo nome={nucleoNome} />
          <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight">Estudantes</h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap justify-end">
        <FiltroStatusEstudantes statusAtual={status} />
        <FiltroBolsistaEstudantes bolsistaAtual={bolsista} />
        <FiltroTurmaEstudantes turmas={turmas.map((t) => ({ id: t.id, nome: t.nome, periodo: t.periodo }))} turmaAtual={turmaId} />
        <ExportarPresencaButton turmaAtual={turmaId} />
        {nucleoInfo?.googleSheetsUrl && (
          <a
            href={nucleoInfo.googleSheetsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={CONTROLE_BOTAO}
          >
             Ver planilha de inscritos
          </a>
        )}
        {(session.user.role === "COORDENACAO" || session.user.role === "ADMIN") && (
          <AbrirNovoForm inline rotulo="Importar planilha">
            <ImportarPlanilhaForm turmas={turmas} />
            <p className="text-xs text-ink-faint mt-2">
              No Google Sheets: Arquivo → Fazer download → Valores separados por vírgula (.csv).
              Depois de escolher o arquivo, diga o que cada coluna significa antes de importar —
              assim nenhum dado cai no campo errado. Nunca importe CPF, RG ou dados bancários.
              Nada é publicado na internet.
            </p>
          </AbrirNovoForm>
        )}
        </div>
      </div>

      <div className="bg-surface border border-border rounded-[18px] p-5">
        <div className="flex gap-2 mb-4">
          <a href="/gestao/estudantes" className={`h-10 inline-flex items-center text-sm font-bold px-4 rounded-full border ${!verArquivados ? "bg-ink text-paper border-ink" : "border-border-strong bg-surface text-ink-soft"}`}>Ativos</a>
          <a href="/gestao/estudantes?arquivo=1" className={`h-10 inline-flex items-center text-sm font-bold px-4 rounded-full border ${verArquivados ? "bg-ink text-paper border-ink" : "border-border-strong bg-surface text-ink-soft"}`}>Ex-alunos</a>
        </div>
        <form className="flex flex-wrap gap-2.5 mb-5">
          {verArquivados && <input type="hidden" name="arquivo" value="1" />}
          {status && <input type="hidden" name="status" value={status} />}
          {bolsista && <input type="hidden" name="bolsista" value={bolsista} />}
          <input
            type="search"
            name="busca"
            defaultValue={busca ?? ""}
            placeholder="Buscar por nome ou nº (EST-00001)"
            className="flex-1 min-w-[220px] rounded-full border border-border-strong px-4 py-2.5 text-sm outline-none focus:border-ink bg-surface"
          />
          <button type="submit" className="font-extrabold text-sm px-5 py-2.5 rounded-full bg-yellow text-yellow-ink">Buscar</button>
        </form>
        {matriculasFiltradas.map((m) => (
          <Link
            href={`/gestao/estudantes/${m.id}`}
            key={m.id}
            className="flex items-center gap-3 py-3 border-b border-border last:border-b-0 hover:bg-paper -mx-2 px-2 rounded-xl"
          >
            <div className="w-9 h-9 rounded-full bg-ink text-paper flex items-center justify-center font-display text-xs flex-shrink-0">
              {m.estudante.user.nome
                .split(" ")
                .slice(0, 2)
                .map((p) => p[0])
                .join("")
                .toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-sm truncate">
                {m.estudante.user.nome}
              </div>
              <div className="text-xs text-ink-faint">
                {formatarCodigoEstudante(m.estudante.codigo)} · {m.turma.nome} · {m.turma.periodo}
              </div>
            </div>
            {m.estudante.bolsista && (
              <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-full bg-yellow/20 text-yellow-ink flex-shrink-0">
                 Bolsista
              </span>
            )}
            <span
              className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded-full flex-shrink-0 ${
                STATUS_TONE[m.estudante.status]
              }`}
            >
              {STATUS_LABEL[m.estudante.status]}
            </span>
          </Link>
        ))}
        {matriculas.length === 0 && (
          <p className="text-sm text-ink-faint py-2">
            Nenhum estudante matriculado ainda.
          </p>
        )}
        <div className="pt-3 mt-1 text-xs text-ink-faint">
          Mostrando {matriculas.length} estudante(s)
        </div>
      </div>
    </div>
  );
}
