"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Mail, X } from "lucide-react";
import { aprovarNaTurma, decidirInscricoes, salvarCriterios } from "@/actions/inscricoes-formulario";
import { Avisar } from "@/components/inscricoes/Avisar";
import { camposAtivos, type Campo } from "@/lib/formularios";
import { SEM_FILTROS, SITUACOES, filtrar, opcoesDe, perguntasDeEscolha, pontosDe, type Aviso, type Candidato, type Criterio, type Filtros, type Situacao } from "@/lib/inscricoes";

const CAMPO = "min-w-0 max-w-full rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm outline-none focus:border-yellow";
const BOTAO = "rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-bold hover:border-ink disabled:opacity-50";
const COR: Record<Situacao, string> = { PENDENTE: "bg-yellow/20 text-ink", APROVADA: "bg-teal text-white", ESPERA: "bg-paper text-ink border border-border-strong", RECUSADA: "bg-terracotta/15 text-terracotta" };
const curto = (t: string, n = 70) => (t.length > n ? `${t.slice(0, n)}…` : t);
const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

function Criterios({ formularioId, perguntas, criterios, mudar }: { formularioId: string; perguntas: Campo[]; criterios: Criterio[]; mudar: (c: Criterio[]) => void }) {
  const [salvo, setSalvo] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const trocar = (i: number, parte: Partial<Criterio>) => { setSalvo(null); mudar(criterios.map((c, j) => (j === i ? { ...c, ...parte } : c))); };
  return (
    <div className="text-sm">
      <p className="text-ink-soft mb-3">Dê pontos para as respostas que têm prioridade. A lista é ordenada do maior para o menor; no empate, vale quem se inscreveu antes.</p>
      <div className="flex flex-col gap-2">
        {criterios.map((c, i) => {
          const p = perguntas.find((x) => x.id === c.campoId);
          return (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select aria-label="Pergunta" value={c.campoId} onChange={(e) => trocar(i, { campoId: e.target.value, opcao: opcoesDe(perguntas.find((x) => x.id === e.target.value)!)[0] })} className={`${CAMPO} sm:w-72`}>{perguntas.map((x) => <option key={x.id} value={x.id}>{curto(x.label)}</option>)}</select>
              <select aria-label="Resposta" value={c.opcao} onChange={(e) => trocar(i, { opcao: e.target.value })} className={`${CAMPO} sm:w-60`}>{p && opcoesDe(p).map((o) => <option key={o} value={o}>{curto(o)}</option>)}</select>
              <label className="flex items-center gap-2 font-semibold"><input type="number" min={-1000} max={1000} value={c.pontos} onChange={(e) => trocar(i, { pontos: Number(e.target.value) })} className={`${CAMPO} w-20`} />pontos</label>
              <button type="button" aria-label="Remover critério" onClick={() => { setSalvo(null); mudar(criterios.filter((_, j) => j !== i)); }} className="p-2 rounded-full hover:bg-paper"><X className="w-4 h-4" aria-hidden="true" /></button>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-3">
        <button type="button" onClick={() => { setSalvo(null); mudar([...criterios, { campoId: perguntas[0].id, opcao: opcoesDe(perguntas[0])[0], pontos: 1 }]); }} className={BOTAO}>Adicionar critério</button>
        <button type="button" disabled={salvando} onClick={() => iniciar(async () => { try { await salvarCriterios(formularioId, criterios); setSalvo("Critérios salvos."); } catch { setSalvo("Não foi possível salvar. Tente de novo."); } })} className="rounded-full bg-yellow text-yellow-ink px-5 py-2 text-sm font-extrabold disabled:opacity-50">{salvando ? "Salvando…" : "Salvar critérios"}</button>
        {salvo && <span role="status" className="font-semibold text-ink-soft">{salvo}</span>}
      </div>
    </div>
  );
}

export type TurmaVaga = { id: string; nome: string; periodo: string; capacidade: number; ocupadas: number };

export function Selecao({ formularioId, nucleo, turmas, campos, candidatos, criteriosIniciais, aviso }: { turmas: TurmaVaga[] | null; formularioId: string; nucleo: string; campos: Campo[]; candidatos: Candidato[]; criteriosIniciais: Criterio[]; aviso: Aviso }) {
  const perguntas = useMemo(() => perguntasDeEscolha(campos), [campos]);
  const visiveis = useMemo(() => camposAtivos(campos).filter((c) => c.tipo !== "secao" && c.tipo !== "arquivo" && !c.sigiloso), [campos]);
  const [f, setF] = useState<Filtros>(SEM_FILTROS);
  const [criterios, setCriterios] = useState(criteriosIniciais);
  const [ordem, setOrdem] = useState<"pontos" | "chegada" | "nome">(criteriosIniciais.length ? "pontos" : "chegada");
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set());
  const [aberto, setAberto] = useState<string | null>(null);
  const [painel, setPainel] = useState<"" | "criterios" | "email" | "turma">("");
  const [vagas, setVagas] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [mudando, iniciar] = useTransition();
  const [turmaId, setTurmaId] = useState(turmas?.length === 1 ? turmas[0].id : "");
  const [feito, setFeito] = useState<{ matriculados: number; falhas: string[] } | null>(null);

  const lista = useMemo(() => {
    const comPontos = filtrar(candidatos, f).map((c) => ({ ...c, pontos: pontosDe(c, criterios) }));
    return comPontos.sort((a, b) => (ordem === "nome" ? a.nome.localeCompare(b.nome, "pt-BR") : (ordem === "pontos" ? b.pontos - a.pontos : 0) || a.quando.localeCompare(b.quando)));
  }, [candidatos, f, criterios, ordem]);
  const totais = Object.keys(SITUACOES).map((s) => [s as Situacao, candidatos.filter((c) => c.situacao === s).length] as const);
  // Só age sobre quem está à vista: um filtro novo nunca deixa alguém marcado escondido.
  const escolhidos = lista.filter((c) => marcados.has(c.id));
  const marcar = (ids: string[]) => setMarcados(new Set(ids));
  const filtrarPor = (id: string, opcoes: string[] | null) => { const r = { ...f.respostas }; if (opcoes) r[id] = opcoes; else delete r[id]; setF({ ...f, respostas: r }); };
  const livres = perguntas.filter((p) => !f.respostas[p.id]);
  const temIdade = candidatos.some((c) => c.idade !== null);
  const filtrando = JSON.stringify(f) !== JSON.stringify(SEM_FILTROS);

  const decidir = (situacao: Situacao) =>
    iniciar(async () => {
      setErro(null);
      const avisados = escolhidos.filter((c) => c.avisadaEm && situacao !== "APROVADA").length;
      const naTurma = escolhidos.filter((c) => c.turma && situacao !== "APROVADA").length;
      if (naTurma && !confirm(`${naTurma === 1 ? "1 pessoa já está" : `${naTurma} pessoas já estão`} em uma turma e vai sair dela. O cadastro continua guardado. Continuar?`)) return;
      if (avisados && !confirm(`${avisados === 1 ? "1 pessoa já recebeu" : `${avisados} pessoas já receberam`} o e-mail de aprovação. Mudar a situação mesmo assim?`)) return;
      try {
        await decidirInscricoes(formularioId, escolhidos.map((c) => c.id), situacao);
        if (situacao !== "APROVADA") setMarcados(new Set());
      } catch {
        setErro("Não foi possível mudar agora. Atualize a página e tente de novo.");
      }
    });

  const matricularEscolhidos = () => {
    const turma = turmas?.find((t) => t.id === turmaId);
    if (!turma) return;
    const novos = escolhidos.filter((c) => c.turma?.id !== turma.id);
    const passa = turma.ocupadas + novos.length - turma.capacidade;
    if (passa > 0 && !confirm(`A turma ${turma.nome} vai passar ${passa === 1 ? "1 vaga" : `${passa} vagas`} do limite de ${turma.capacidade}. Matricular mesmo assim?`)) return;
    iniciar(async () => {
      setErro(null);
      setFeito(null);
      const total = { matriculados: 0, falhas: [] as string[] };
      const ids = escolhidos.map((c) => c.id);
      try {
        for (let i = 0; i < ids.length; i += 10) {
          const r = await aprovarNaTurma(formularioId, ids.slice(i, i + 10), turma.id);
          total.matriculados += r.matriculados;
          total.falhas.push(...r.falhas);
        }
        setPainel("");
      } catch {
        setErro("A matrícula parou no meio. Atualize a página e tente de novo: quem já entrou na turma não entra em dobro.");
      }
      setFeito(total);
    });
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Situação">
        {([["", candidatos.length], ...totais] as [Situacao | "", number][]).map(([s, n]) => (
          <button key={s} type="button" aria-pressed={f.situacao === s} onClick={() => setF({ ...f, situacao: s })} className={`rounded-full px-4 py-2 text-sm font-bold ${f.situacao === s ? "bg-ink text-paper" : "bg-surface border border-border text-ink-soft"}`}>{s ? SITUACOES[s] : "Todas"} ({n})</button>
        ))}
      </div>

      <div className="bg-surface border border-border rounded-[18px] p-4 sm:p-5 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <input type="search" aria-label="Buscar" placeholder="Buscar por nome, e-mail ou telefone" value={f.busca} onChange={(e) => setF({ ...f, busca: e.target.value })} className={`${CAMPO} flex-1 basis-56`} />
          {livres.length > 0 && (
            <select aria-label="Adicionar filtro" value="" onChange={(e) => filtrarPor(e.target.value, [])} className={`${CAMPO} sm:w-52 font-bold`}>
              <option value="">+ Filtrar por resposta</option>
              {livres.map((p) => <option key={p.id} value={p.id}>{curto(p.label)}</option>)}
            </select>
          )}
          <select aria-label="E-mail de aprovação" value={f.aviso} onChange={(e) => setF({ ...f, aviso: e.target.value as Filtros["aviso"] })} className={CAMPO}>
            <option value="">E-mail: todos</option><option value="nao">Ainda não avisados</option><option value="sim">Já avisados</option>
          </select>
          {temIdade && (
            <span className="flex items-center gap-2 text-sm">
              Idade <input type="number" min={0} aria-label="Idade mínima" placeholder="de" value={f.idadeMin} onChange={(e) => setF({ ...f, idadeMin: e.target.value })} className={`${CAMPO} w-[70px]`} /> a <input type="number" min={0} aria-label="Idade máxima" placeholder="até" value={f.idadeMax} onChange={(e) => setF({ ...f, idadeMax: e.target.value })} className={`${CAMPO} w-[70px]`} />
            </span>
          )}
          {filtrando && <button type="button" onClick={() => setF(SEM_FILTROS)} className="px-2 py-2 text-sm font-bold text-terracotta">Limpar filtros</button>}
        </div>
        {Object.entries(f.respostas).map(([id, marcadas]) => {
          const p = perguntas.find((x) => x.id === id)!;
          const extras = [...new Set(candidatos.flatMap((c) => c.respostas[id] ?? []))].filter((o) => !opcoesDe(p).includes(o));
          return (
            <fieldset key={id} className="mt-3 rounded-xl bg-paper p-4">
              <div className="flex items-start justify-between gap-3 mb-2">
                <span className="text-sm font-bold">{curto(p.label, 140)}</span>
                <button type="button" aria-label="Remover este filtro" onClick={() => filtrarPor(id, null)} className="p-1.5 rounded-full hover:bg-surface"><X className="w-4 h-4" aria-hidden="true" /></button>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2 max-h-48 overflow-y-auto">
                {[...opcoesDe(p), ...extras].map((o) => (
                  <label key={o} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={marcadas.includes(o)} onChange={() => filtrarPor(id, marcadas.includes(o) ? marcadas.filter((x) => x !== o) : [...marcadas, o])} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--teal)]" />{curto(o, 90)}</label>
                ))}
              </div>
            </fieldset>
          );
        })}
        <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-border">
          <label className="flex items-center gap-2 text-sm font-semibold">Ordem
            <select value={ordem} onChange={(e) => setOrdem(e.target.value as typeof ordem)} className={CAMPO}><option value="pontos">Maior pontuação</option><option value="chegada">Quem se inscreveu antes</option><option value="nome">Nome</option></select>
          </label>
          {perguntas.length > 0 && <button type="button" aria-expanded={painel === "criterios"} onClick={() => { setPainel(painel === "criterios" ? "" : "criterios"); setOrdem("pontos"); }} className={BOTAO}>Critérios de prioridade{criterios.length > 0 && ` (${criterios.length})`}</button>}
        </div>
        {painel === "criterios" && <div className="mt-4"><Criterios formularioId={formularioId} perguntas={perguntas} criterios={criterios} mudar={setCriterios} /></div>}
      </div>

      {painel === "email" && <Avisar formularioId={formularioId} nucleo={nucleo} estudantes={!!turmas} pessoas={escolhidos} inicial={aviso} fechar={() => setPainel("")} />}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3 text-sm">
        <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={lista.length > 0 && escolhidos.length === lista.length} onChange={(e) => marcar(e.target.checked ? lista.map((c) => c.id) : [])} className="w-[18px] h-[18px] accent-[var(--teal)]" />Selecionar todas ({lista.length})</label>
        <span className="flex items-center gap-2">ou as primeiras <input type="number" min={1} aria-label="Quantidade de vagas" placeholder="vagas" value={vagas} onChange={(e) => { setVagas(e.target.value); marcar(lista.slice(0, Math.max(0, Number(e.target.value))).map((c) => c.id)); }} className={`${CAMPO} w-24 py-2`} /> da lista</span>
      </div>

      {escolhidos.length > 0 && (
        <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-[18px] border border-border bg-surface p-3 mb-3 shadow-[0_6px_18px_-12px_rgba(20,22,31,0.4)]">
          <strong className="text-sm px-2">{escolhidos.length === 1 ? "1 selecionada" : `${escolhidos.length} selecionadas`}</strong>
          <button type="button" disabled={mudando} onClick={() => { setFeito(null); if (turmas) setPainel(painel === "turma" ? "" : "turma"); else decidir("APROVADA"); }} className="rounded-full bg-teal text-white px-4 py-2 text-sm font-bold disabled:opacity-50">Aprovar</button>
          <button type="button" disabled={mudando} onClick={() => decidir("ESPERA")} className={BOTAO}>Lista de espera</button>
          <button type="button" disabled={mudando} onClick={() => decidir("RECUSADA")} className={BOTAO}>Não selecionar</button>
          <button type="button" disabled={mudando} onClick={() => decidir("PENDENTE")} className={BOTAO}>Voltar para pendente</button>
          <button type="button" onClick={() => { setPainel("email"); scrollTo({ top: 0, behavior: "smooth" }); }} className="inline-flex items-center gap-2 rounded-full bg-yellow text-yellow-ink px-4 py-2 text-sm font-extrabold"><Mail className="w-4 h-4" aria-hidden="true" />Avisar por e-mail</button>
          {erro && <span role="alert" className="text-sm font-semibold text-terracotta">{erro}</span>}
        </div>
      )}

      {painel === "turma" && turmas && escolhidos.length > 0 && (
        <section aria-label="Aprovar e matricular" className="bg-surface border-2 border-teal rounded-[18px] p-5 mb-3 text-sm">
          <h2 className="font-extrabold text-base mb-1">Aprovar {escolhidos.length === 1 ? "1 pessoa" : `${escolhidos.length} pessoas`} e matricular na turma</h2>
          <p className="text-ink-soft mb-4">O site cria o acesso ao portal de cada estudante. A senha é a própria pessoa que cria, com um código que chega por e-mail.</p>
          {turmas.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Turma" value={turmaId} onChange={(e) => setTurmaId(e.target.value)} className={`${CAMPO} sm:w-96`}>
                <option value="">Escolha a turma</option>
                {turmas.map((t) => <option key={t.id} value={t.id}>{t.nome} · {t.ocupadas} de {t.capacidade} vagas ocupadas</option>)}
              </select>
              <button type="button" disabled={mudando || !turmaId} onClick={matricularEscolhidos} className="rounded-full bg-teal text-white px-5 py-2.5 font-extrabold disabled:opacity-50">{mudando ? "Matriculando…" : "Aprovar e matricular"}</button>
            </div>
          ) : (
            <p>Este núcleo ainda não tem turma. <Link href="/gestao/turmas" className="font-bold text-terracotta">Criar turma</Link></p>
          )}
          <button type="button" disabled={mudando} onClick={() => { setPainel(""); decidir("APROVADA"); }} className="mt-3 font-bold text-ink-soft hover:text-ink">Só aprovar e escolher a turma depois</button>
        </section>
      )}
      {feito && (
        <div role="status" className="bg-surface border border-border rounded-[14px] p-4 mb-3 text-sm">
          <p className="font-bold">{feito.matriculados === 1 ? "1 estudante aprovado e matriculado." : `${feito.matriculados} estudantes aprovados e matriculados.`} O e-mail só sai quando você clicar em Avisar por e-mail.</p>
          {feito.falhas.length > 0 && <p className="mt-1 text-terracotta">Não foi possível matricular: {feito.falhas.join("; ")}.</p>}
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {lista.map((c) => (
          <li key={c.id} className={`bg-surface border rounded-[14px] ${marcados.has(c.id) ? "border-teal" : "border-border"}`}>
            <div className="flex items-center gap-3 px-4 py-3">
              <input type="checkbox" aria-label={`Selecionar ${c.nome}`} checked={marcados.has(c.id)} onChange={() => marcar(marcados.has(c.id) ? [...marcados].filter((x) => x !== c.id) : [...marcados, c.id])} className="w-[18px] h-[18px] shrink-0 accent-[var(--teal)]" />
              <button type="button" aria-expanded={aberto === c.id} onClick={() => setAberto(aberto === c.id ? null : c.id)} className="min-w-0 flex-1 text-left">
                <span className="block font-bold text-sm break-words">{c.nome}</span>
                <span className="block text-xs text-ink-soft break-words">{[c.idade !== null && `${c.idade} anos`, c.email || "sem e-mail", c.telefone, c.turma && `turma ${c.turma.nome}`, `inscrição em ${data(c.quando)}`].filter(Boolean).join(" · ")}</span>
              </button>
              <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0 text-xs font-bold">
                {criterios.length > 0 && <span className="px-2 py-1">{c.pontos} {Math.abs(c.pontos) === 1 ? "ponto" : "pontos"}</span>}
                <span className={`rounded-full px-3 py-1 ${COR[c.situacao]}`}>{SITUACOES[c.situacao]}</span>
                {c.avisadaEm && <span className="inline-flex items-center gap-1 px-2 py-1 text-teal"><Mail className="w-3.5 h-3.5" aria-hidden="true" />Avisada em {data(c.avisadaEm)}</span>}
              </div>
            </div>
            {aberto === c.id && (
              <div className="border-t border-border px-4 py-4">
                <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
                  {visiveis.filter((p) => c.respostas[p.id]?.length).map((p) => {
                    const v = c.respostas[p.id];
                    return <div key={p.id} className="min-w-0"><dt className="text-xs font-bold text-ink-soft">{curto(p.label, 110)}</dt><dd className="text-sm whitespace-pre-line break-words">{p.tipo === "data" ? String(v).split("-").reverse().join("/") : Array.isArray(v) ? v.map((x) => curto(x, 120)).join(", ") : v}</dd></div>;
                  })}
                </dl>
                <Link href={`/gestao/formularios/${formularioId}?aba=respostas&resposta=${c.id}`} className="inline-block mt-4 text-sm font-bold text-terracotta">Ver resposta completa, com documentos</Link>
              </div>
            )}
          </li>
        ))}
      </ul>
      {lista.length === 0 && <p className="bg-surface border border-border rounded-[14px] p-5 text-sm text-ink-soft">{candidatos.length ? "Ninguém corresponde a estes filtros." : "Nenhuma inscrição recebida ainda."}</p>}
    </div>
  );
}
