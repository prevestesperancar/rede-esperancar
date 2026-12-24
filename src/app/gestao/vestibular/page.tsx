import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { CAMPOS_NOTA, COTAS_UERJ, EXAMES, ISENCOES, perdeuCota, totalUerj, type Exame, type Resposta } from "@/lib/vestibular";
import { painelDoNucleo, type Pessoa } from "@/lib/vestibular-servidor";

const PAPEIS = ["COORDENACAO", "APOIO_PSICOSSOCIAL", "APOIO_PEDAGOGICO"];
const ISENCAO_CURTA: Record<keyof typeof ISENCOES, string> = { CONSEGUI: "Conseguiu", NEGADA: "Pediu e não conseguiu", NAO_PEDI: "Não pediu" };
const numero = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const VISTAS = { todos: "Todos", inscritos: "Inscritos", fizeram: "Fizeram a prova", sem: "Sem resposta", cota: "Alerta de cota" } as const;
type Vista = keyof typeof VISTAS;

function mostrar(v: Vista, p: Pessoa, r?: Resposta) {
  if (v === "inscritos") return r?.inscrito === true;
  if (v === "fizeram") return r?.fez === true;
  if (v === "sem") return r?.inscrito == null;
  return v === "cota" ? perdeuCota(r, p.direito) : true;
}

export default async function VestibularGestaoPage({ searchParams }: { searchParams: Promise<{ exame?: string; ver?: string }> }) {
  const u = (await auth())?.user;
  if (!u) redirect("/login");
  if (!u.nucleoId || !PAPEIS.includes(u.role)) redirect("/gestao");
  const { exame: pedido, ver } = await searchParams;
  const { exames: lidos, pessoas } = await painelDoNucleo(u.nucleoId);
  const exames = [...lidos].sort((a, b) => b.ano - a.ano || (a.datas.prova?.inicio ?? "").localeCompare(b.datas.prova?.inicio ?? ""));
  // O apoio pedagógico não vê renda, raça/cor nem o grupo da cota.
  const verPerfil = u.role !== "APOIO_PEDAGOGICO";
  const atual = exames.find((e) => e.id === pedido) ?? exames[0];
  const vistas = (Object.keys(VISTAS) as Vista[]).filter((v) => v !== "cota" || atual?.tipo === "DISCURSIVA");
  const vista = vistas.find((v) => v === ver) ?? "todos";
  const eqs = atual ? exames.filter((e) => e.ano === atual.ano && e.tipo.startsWith("EQ")) : [];
  const lista = atual ? pessoas.filter((p) => mostrar(vista, p, p.respostas.get(atual.id))) : [];

  const resultado = (e: Exame, p: Pessoa, r?: Resposta) => {
    if (r?.conceito) return `Conceito ${r.conceito}`;
    if (!r?.notas) return "";
    const total = e.tipo === "DISCURSIVA" ? totalUerj(r.notas, eqs.map((q) => p.respostas.get(q.id)?.conceito)) : null;
    return (
      <>
        {total !== null && <b className="block">Total {numero(total)} de 100</b>}
        {CAMPOS_NOTA[e.tipo]!.map((c) => <span key={c.id} className="block">{c.rotulo}: {numero(r.notas![c.id])}</span>)}
      </>
    );
  };
  const cota = (p: Pessoa, r?: Resposta) => {
    if (r?.cota && r.cota !== "NAO") return verPerfil ? COTAS_UERJ[r.cota as keyof typeof COTAS_UERJ] : "Inscreveu-se";
    const sem = r?.cota === "NAO" ? "Não se inscreveu" : "";
    if (r?.inscrito === false || p.direito.situacao === "SEM_INDICIO") return sem;
    const provavel = p.direito.situacao === "PROVAVEL";
    return (
      <>
        {sem && <span className="block">{sem}</span>}
        <b className={provavel ? "text-terracotta" : ""}>{provavel ? "Pode ter direito" : "Conferir se tem direito"}</b>
        {verPerfil && <span className="block text-ink-soft">{provavel ? p.direito.grupos.map((g) => COTAS_UERJ[g]).join("; ") : `Falta confirmar: ${p.direito.falta.join(", ")}`}</span>}
      </>
    );
  };
  const aba = (ativa: boolean) => `text-sm font-bold px-4 py-2 rounded-full border ${ativa ? "bg-ink text-paper border-ink" : "bg-surface border-border hover:border-ink"}`;

  return (
    <div>
      <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight mb-2">Vestibulares</h1>
      <p className="text-sm text-ink-soft mb-6">O que cada estudante ativo respondeu no app. As datas são cadastradas pelo admin geral.</p>
      {!atual ? <p className="text-sm">Nenhum exame ligado ainda. Quando o admin geral cadastrar as datas e ligar as perguntas, as respostas aparecem aqui.</p> : (
        <>
          <nav aria-label="Exames" className="flex flex-wrap gap-2 mb-4">
            {exames.map((e) => <Link key={e.id} href={`/gestao/vestibular?exame=${e.id}`} aria-current={e.id === atual.id ? "page" : undefined} className={aba(e.id === atual.id)}>{EXAMES[e.tipo].curto} {e.ano}</Link>)}
          </nav>
          <nav aria-label="Mostrar" className="flex flex-wrap gap-x-5 gap-y-2 mb-4 text-sm">
            {vistas.map((v) => (
              <Link key={v} href={`/gestao/vestibular?exame=${atual.id}&ver=${v}`} aria-current={v === vista ? "true" : undefined} className={v === vista ? "font-extrabold underline underline-offset-4" : "text-ink-soft hover:text-ink"}>
                {VISTAS[v]} ({pessoas.filter((p) => mostrar(v, p, p.respostas.get(atual.id))).length})
              </Link>
            ))}
          </nav>
          <div className="bg-surface border border-border rounded-[18px] overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-ink-soft border-b border-border">
                <tr>{["Estudante", "Inscrição", "Isenção", "Prova", "Resultado", ...(atual.tipo === "DISCURSIVA" ? ["Cota"] : [])].map((t) => <th key={t} scope="col" className="font-bold px-4 py-3">{t}</th>)}</tr>
              </thead>
              <tbody>
                {lista.map((p) => {
                  const r = p.respostas.get(atual.id);
                  return (
                    <tr key={p.id} className="border-b border-border last:border-b-0 align-top">
                      <th scope="row" className="px-4 py-3 font-bold">{p.nome}<span className="block font-normal text-ink-soft">{p.turmas}</span></th>
                      <td className="px-4 py-3">{r?.inscrito === true ? "Sim" : r?.inscrito === false ? "Não" : r?.relembrarEm ? "Disse que ainda vai" : <span className="text-ink-faint">Sem resposta</span>}</td>
                      <td className="px-4 py-3">{r?.isencao ? ISENCAO_CURTA[r.isencao as keyof typeof ISENCOES] : ""}</td>
                      <td className="px-4 py-3">{r?.fez === true ? "Fez" : r?.fez === false ? "Não fez" : ""}</td>
                      <td className="px-4 py-3">{resultado(atual, p, r)}</td>
                      {atual.tipo === "DISCURSIVA" && <td className="px-4 py-3 max-w-xs">{cota(p, r)}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {lista.length === 0 && <p className="text-sm text-ink-soft p-4">Ninguém nesta lista.</p>}
          </div>
        </>
      )}
    </div>
  );
}
