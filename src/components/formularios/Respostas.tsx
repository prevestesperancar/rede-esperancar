import Link from "next/link";
import { FileText } from "lucide-react";
import { apagarResposta } from "@/actions/formularios";
import { ApagarItemButton } from "@/components/gestao/ApagarItemButton";
import { ehArquivo, temOpcoes, textoDaResposta, vazio, type Campo, type Respostas as Dados, type Valor } from "@/lib/formularios";

type Resposta = { id: string; quando: Date; dados: Dados };
const quando = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
const legivel = (c: Campo, v: Valor | undefined) => (c.tipo === "data" && typeof v === "string" ? v.split("-").reverse().join("/") : textoDaResposta(v));

function Conteudo({ formularioId, respostaId, campo, valor }: { formularioId: string; respostaId: string; campo: Campo; valor?: Valor }) {
  if (ehArquivo(valor)) {
    return <a href={`/gestao/formularios/${formularioId}/arquivo/${respostaId}/${campo.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-bold text-terracotta"><FileText className="w-4 h-4 shrink-0" aria-hidden="true" />{valor.nome}</a>;
  }
  return <>{legivel(campo, valor) || "—"}</>;
}

function Resumo({ campo, respostas }: { campo: Campo; respostas: Resposta[] }) {
  const valores = respostas.map((r) => r.dados[campo.id]).filter((v) => !vazio(v));
  const contavel = temOpcoes(campo) || campo.tipo === "checkbox";
  const totais = new Map<string, number>((campo.tipo === "checkbox" ? ["Sim", "Não"] : (campo.opcoes ?? [])).map((o) => [o, 0]));
  if (contavel) for (const v of valores.flatMap((x) => (Array.isArray(x) ? x : [textoDaResposta(x)]))) totais.set(v, (totais.get(v) ?? 0) + 1);
  // Em listas longas (bairros), só o que foi escolhido, do maior para o menor.
  const linhas = totais.size > 12 ? [...totais].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]) : [...totais];
  return (
    <section className="bg-surface border border-border rounded-[14px] p-5 sm:p-6">
      <h2 className="font-bold text-[15px] whitespace-pre-line break-words">{campo.label}{campo.removido && <span className="text-ink-faint font-normal"> (pergunta excluída)</span>}</h2>
      <p className="text-xs text-ink-soft mt-1 mb-4">{valores.length === 1 ? "1 resposta" : `${valores.length} respostas`}</p>
      {contavel ? (
        <ul className="flex flex-col gap-3">
          {linhas.map(([o, n]) => (
            <li key={o} className="text-sm">
              <div className="flex justify-between gap-4 mb-1"><span className="min-w-0 break-words">{o}</span><span className="font-bold shrink-0">{n} ({valores.length ? Math.round((n / valores.length) * 100) : 0}%)</span></div>
              <div className="h-2.5 rounded-full bg-paper overflow-hidden"><div className="h-full rounded-full bg-teal" style={{ width: `${valores.length ? (n / valores.length) * 100 : 0}%` }} /></div>
            </li>
          ))}
        </ul>
      ) : campo.sigiloso || campo.tipo === "arquivo" ? (
        <p className="text-sm text-ink-soft">{campo.tipo === "arquivo" ? "Os arquivos" : "Os dados sigilosos"} aparecem na resposta de cada pessoa.</p>
      ) : (
        <ul className="flex flex-col gap-1.5 max-h-72 overflow-y-auto">
          {valores.map((v, i) => <li key={i} className="rounded-lg bg-paper px-3 py-2 text-sm whitespace-pre-line break-words">{legivel(campo, v)}</li>)}
        </ul>
      )}
    </section>
  );
}

export function Respostas({ formularioId, campos, respostas, ver, n, selecionar }: { formularioId: string; campos: Campo[]; respostas: Resposta[]; ver?: string; n: number; selecionar: boolean }) {
  if (respostas.length === 0) return <p className="text-center text-sm text-ink-soft py-10">Nenhuma resposta ainda. Abra o formulário e envie o link.</p>;
  const base = `/gestao/formularios/${formularioId}?aba=respostas`;
  const modo = ver === "tabela" || ver === "pessoa" ? ver : "resumo";
  const i = Math.min(Math.max(Number.isInteger(n) ? n : 1, 1), respostas.length) - 1;
  const atual = respostas[i];
  const passo = "px-4 py-2 rounded-full border border-border-strong text-sm font-bold";
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap gap-2">
          {[["resumo", "Resumo"], ["pessoa", "Uma por uma"], ["tabela", "Tabela"]].map(([id, nome]) => (
            <Link key={id} href={`${base}&ver=${id}`} aria-current={modo === id ? "page" : undefined} className={`rounded-full px-4 py-2 text-sm font-bold ${modo === id ? "bg-ink text-paper" : "bg-surface border border-border text-ink-soft"}`}>{nome}</Link>
          ))}
        </div>
        {selecionar && <Link href={`/gestao/inscricoes?formulario=${formularioId}`} className="ml-auto font-bold text-sm px-4 py-2 rounded-full border border-border-strong text-ink-soft hover:text-ink">Selecionar inscritos</Link>}
        <a href={`/gestao/formularios/${formularioId}/export`} className="font-bold text-sm px-4 py-2 rounded-full bg-yellow text-yellow-ink">Baixar planilha</a>
      </div>

      {modo === "resumo" && <div className="max-w-[760px] mx-auto flex flex-col gap-3">{campos.map((c) => <Resumo key={c.id} campo={c} respostas={respostas} />)}</div>}

      {modo === "pessoa" && (
        <div className="max-w-[760px] mx-auto">
          <div className="flex flex-wrap items-center gap-3 mb-3 text-sm">
            {i > 0 ? <Link href={`${base}&ver=pessoa&n=${i}`} className={passo}>Anterior</Link> : <span className={`${passo} opacity-40`}>Anterior</span>}
            <span className="font-bold">{i + 1} de {respostas.length}</span>
            {i + 1 < respostas.length ? <Link href={`${base}&ver=pessoa&n=${i + 2}`} className={passo}>Próxima</Link> : <span className={`${passo} opacity-40`}>Próxima</span>}
            <span className="ml-auto text-ink-soft">Enviada em {quando(atual.quando)}</span>
            <ApagarItemButton id={atual.id} action={apagarResposta.bind(null, formularioId)} label="Apagar resposta" confirmMessage="Apagar esta resposta e os arquivos dela, também no Drive? Não dá para desfazer." />
          </div>
          <dl className="bg-surface border border-border rounded-[14px] px-5 sm:px-6">
            {campos.filter((c) => !vazio(atual.dados[c.id])).map((c) => (
              <div key={c.id} className="py-4 border-b border-border last:border-b-0">
                <dt className="text-xs font-bold text-ink-soft whitespace-pre-line">{c.label}</dt>
                <dd className="text-sm mt-1 whitespace-pre-line break-words"><Conteudo formularioId={formularioId} respostaId={atual.id} campo={c} valor={atual.dados[c.id]} /></dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {modo === "tabela" && (
        <div className="bg-surface border border-border rounded-[14px] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {["Enviada em", ...campos.map((c) => c.label)].map((t, j) => <th key={j} title={t} className="text-left text-xs text-ink-soft px-4 py-3 min-w-[130px] max-w-[240px] truncate">{t}</th>)}
              </tr>
            </thead>
            <tbody>
              {respostas.map((r, j) => (
                <tr key={r.id} className="border-b border-border last:border-b-0">
                  <td className="px-4 py-3 whitespace-nowrap"><Link href={`${base}&ver=pessoa&n=${j + 1}`} className="font-bold text-terracotta">{quando(r.quando)}</Link></td>
                  {campos.map((c) => (
                    <td key={c.id} className="px-4 py-3 max-w-[240px] truncate">{c.sigiloso && !vazio(r.dados[c.id]) ? "•••••" : <Conteudo formularioId={formularioId} respostaId={r.id} campo={c} valor={r.dados[c.id]} />}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
