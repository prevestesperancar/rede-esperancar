"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EXAMES, MARCOS, marcosDo, nomeDoExame, prazoLegivel, type Datas, type Exame, type Marco, type TipoExame } from "@/lib/vestibular";

const CAMPO = "rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm outline-none focus:border-ink";
const DICAS: Partial<Record<Marco, string>> = {
  isencao: "Se o edital tiver.",
  inscricao: "No primeiro dia, o app pergunta quem se inscreveu.",
  cotas: "O app avisa quem pode ter direito.",
  prova: "No dia seguinte, o app pergunta quem fez. No ENEM, use os dois dias.",
  resultado: "Neste dia, o app pergunta o conceito ou as notas. Pode preencher depois.",
};
type Linha = { inicio: string; fim: string };
type Outra = Linha & { chave: number; titulo: string };
const linha = (p?: { inicio: string; fim?: string }): Linha => ({ inicio: p?.inicio ?? "", fim: p?.fim ?? "" });

async function enviar(metodo: "POST" | "DELETE", corpo: object) {
  try {
    const r = await fetch("/api/admin/vestibulares", { method: metodo, headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) });
    if (r.ok) return "";
    return ((await r.json().catch(() => null)) as { erro?: string } | null)?.erro ?? "Não foi possível salvar agora. Tente de novo.";
  } catch {
    return "Não deu certo: confira a internet e tente de novo.";
  }
}

function Dias({ nome, valor, mudar }: { nome: string; valor: Linha; mudar: (v: Linha) => void }) {
  return (
    <span className="flex items-center gap-2 text-sm">
      <input type="date" aria-label={`${nome}: primeiro dia`} value={valor.inicio} onChange={(e) => mudar({ ...valor, inicio: e.target.value })} className={CAMPO} />
      até
      <input type="date" aria-label={`${nome}: último dia`} value={valor.fim} min={valor.inicio || undefined} onChange={(e) => mudar({ ...valor, fim: e.target.value })} className={CAMPO} />
    </span>
  );
}

function Formulario({ exame, anoInicial, fechar }: { exame?: Exame; anoInicial: number; fechar: () => void }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<TipoExame>(exame?.tipo ?? "EQ1");
  const [ano, setAno] = useState(String(exame?.ano ?? anoInicial));
  const [datas, setDatas] = useState(() => Object.fromEntries((Object.keys(MARCOS) as Marco[]).map((m) => [m, linha(exame?.datas[m])])) as Record<Marco, Linha>);
  const [outras, setOutras] = useState<Outra[]>(() => (exame?.datas.outras ?? []).map((o, i) => ({ chave: i, titulo: o.titulo, ...linha(o) })));
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const trocar = (chave: number, m: Partial<Outra>) => setOutras((l) => l.map((o) => (o.chave === chave ? { ...o, ...m } : o)));

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setSalvando(true);
        const problema = await enviar("POST", { id: exame?.id, tipo, ano, datas: { ...datas, outras } });
        setSalvando(false);
        setErro(problema);
        if (!problema) {
          router.refresh();
          fechar();
        }
      }}
    >
      <div className="flex flex-wrap gap-4">
        <label className="flex flex-col gap-1 text-sm font-bold">Exame
          <select value={tipo} disabled={!!exame} onChange={(e) => setTipo(e.target.value as TipoExame)} className={`${CAMPO} disabled:opacity-60`}>
            {Object.entries(EXAMES).map(([id, e]) => <option key={id} value={id}>{e.nome}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">Vestibular (ano de entrada)
          <input inputMode="numeric" value={ano} onChange={(e) => setAno(e.target.value)} className={`${CAMPO} w-28`} />
        </label>
      </div>
      <div className="flex flex-col">
        {marcosDo(tipo).map((m) => (
          <div key={m} className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-b border-border">
            <span className="text-sm"><b className="block">{MARCOS[m]}</b><span className="text-ink-soft">{DICAS[m]}</span></span>
            <Dias nome={MARCOS[m]} valor={datas[m]} mudar={(v) => setDatas((d) => ({ ...d, [m]: v }))} />
          </div>
        ))}
        {outras.map((o) => (
          <div key={o.chave} className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-b border-border">
            <input aria-label="Nome da data" placeholder="Ex.: Pedido de revisão de notas" value={o.titulo} maxLength={120} onChange={(e) => trocar(o.chave, { titulo: e.target.value })} className={`${CAMPO} flex-1 min-w-[200px]`} />
            <Dias nome={o.titulo || "Outra data"} valor={o} mudar={(v) => trocar(o.chave, { inicio: v.inicio, fim: v.fim })} />
            <button type="button" aria-label={`Tirar ${o.titulo || "esta data"}`} onClick={() => setOutras((l) => l.filter((x) => x.chave !== o.chave))} className="p-2"><X className="w-4 h-4" aria-hidden="true" /></button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setOutras((l) => [...l, { chave: Math.max(-1, ...l.map((o) => o.chave)) + 1, titulo: "", inicio: "", fim: "" }])} className="self-start inline-flex items-center gap-1.5 text-sm font-bold underline">
        <Plus className="w-4 h-4" aria-hidden="true" /> Outra data do edital
      </button>
      {erro && <p role="alert" className="text-sm font-bold text-terracotta">{erro}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={salvando} className="rounded-full bg-yellow text-yellow-ink font-extrabold text-sm px-5 py-2.5 disabled:opacity-60">{salvando ? "Salvando…" : "Salvar datas"}</button>
        <button type="button" onClick={fechar} className="text-sm font-bold px-2">Cancelar</button>
      </div>
    </form>
  );
}

export function NovoExame({ anoInicial }: { anoInicial: number }) {
  const [aberto, setAberto] = useState(false);
  if (!aberto) return <button type="button" onClick={() => setAberto(true)} className="self-start inline-flex items-center gap-2 rounded-full bg-yellow text-yellow-ink font-extrabold text-sm px-5 py-3"><Plus className="w-4 h-4" aria-hidden="true" /> Cadastrar exame</button>;
  return <div className="bg-surface border border-border rounded-[18px] p-5"><Formulario anoInicial={anoInicial} fechar={() => setAberto(false)} /></div>;
}

function listar(tipo: TipoExame, datas: Datas) {
  return [...marcosDo(tipo).flatMap((m) => (datas[m] ? [{ titulo: MARCOS[m] as string, ...datas[m]! }] : [])), ...(datas.outras ?? [])];
}

export function CartaoExame({ exame, respostas, afetados }: { exame: Exame; respostas: number; afetados: number }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [confirmar, setConfirmar] = useState<null | "ligar" | "apagar">(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function fazer(metodo: "POST" | "DELETE", corpo: object) {
    setOcupado(true);
    const problema = await enviar(metodo, { id: exame.id, ...corpo });
    setOcupado(false);
    setErro(problema);
    setConfirmar(null);
    if (!problema) router.refresh();
  }
  return (
    <section className="bg-surface border border-border rounded-[18px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="font-extrabold text-base">{nomeDoExame(exame)}</h2>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${exame.ativo ? "bg-teal/10 text-teal" : "bg-ink-faint/10 text-ink-soft"}`}>{exame.ativo ? "Perguntas ligadas" : "Perguntas desligadas"}</span>
      </div>
      {editando ? <Formulario exame={exame} anoInicial={exame.ano} fechar={() => setEditando(false)} /> : (
        <>
          <ul className="text-sm mb-4 max-w-xl">
            {listar(exame.tipo, exame.datas).map((d, i) => <li key={i} className="flex justify-between gap-3 py-1.5 border-b border-border last:border-b-0"><span>{d.titulo}</span><b>{prazoLegivel(d)}</b></li>)}
          </ul>
          <p className="text-sm text-ink-soft mb-3">{respostas === 1 ? "1 estudante já respondeu." : `${respostas} estudantes já responderam.`}</p>
          {confirmar ? (
            <div role="alertdialog" aria-label="Confirmar" className="rounded-2xl bg-paper p-4 text-sm">
              <p className="mb-3">{confirmar === "ligar"
                ? `Ao ligar, os ${afetados} estudantes ativos da rede precisam responder para continuar usando o app, conforme as datas acima. Eles também recebem lembretes dos prazos.`
                : "Apagar este exame e suas datas? Não dá para desfazer."}</p>
              <button type="button" disabled={ocupado} onClick={() => (confirmar === "ligar" ? fazer("POST", { ativo: true }) : fazer("DELETE", {}))} className="rounded-full bg-ink text-paper font-bold px-4 py-2 mr-3">{confirmar === "ligar" ? "Ligar as perguntas" : "Apagar"}</button>
              <button type="button" onClick={() => setConfirmar(null)} className="font-bold">Cancelar</button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-4 text-sm font-bold">
              <button type="button" disabled={ocupado} onClick={() => (exame.ativo ? fazer("POST", { ativo: false }) : setConfirmar("ligar"))} className="underline">{exame.ativo ? "Desligar perguntas" : "Ligar perguntas"}</button>
              <button type="button" onClick={() => setEditando(true)} className="underline">Editar datas</button>
              {respostas === 0 && <button type="button" onClick={() => setConfirmar("apagar")} className="underline text-terracotta">Apagar</button>}
            </div>
          )}
          {erro && <p role="alert" className="text-sm font-bold text-terracotta mt-3">{erro}</p>}
        </>
      )}
    </section>
  );
}
