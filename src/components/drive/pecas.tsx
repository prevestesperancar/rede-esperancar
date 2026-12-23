"use client";

import { useEffect, useState } from "react";
import { Archive, File, FileAudio, FileSpreadsheet, FileText, Folder, Image as Imagem, Presentation, Video, type LucideIcon } from "lucide-react";
import {
  compartilharDrive, descreverDrive, detalhesDrive, partilhaDoItem, pastasDeDestino, restaurarVersao, type Resposta,
} from "@/actions/drive";
import { tamanhoLegivel, tipoDoArquivo, type ItemVisto, type TipoArquivo } from "@/lib/drive";
import { BOTAO, BOTAO_CLARO, CAMPO, Janela } from "@/components/drive/Janela";

export const enderecoDoArquivo = (id: string, extra = "") => `/api/drive/arquivo/${id}${extra}`;
export const dataCurta = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

const DESENHO: Record<TipoArquivo, [LucideIcon, string]> = {
  imagem: [Imagem, "text-teal"], video: [Video, "text-terracotta"], audio: [FileAudio, "text-terracotta"], pdf: [FileText, "text-terracotta"], texto: [FileText, "text-ink-soft"],
  planilha: [FileSpreadsheet, "text-teal"], documento: [FileText, "text-teal"], apresentacao: [Presentation, "text-yellow-deep"], compactado: [Archive, "text-ink-soft"], outro: [File, "text-ink-soft"],
};

export function Desenho({ item, grande = false }: { item: ItemVisto; grande?: boolean }) {
  const [quebrou, setQuebrou] = useState(false);
  const t = grande ? "w-11 h-11" : "w-5 h-5";
  if (item.pasta) return <Folder aria-hidden="true" className={`${t} text-yellow fill-yellow/25`} />;
  // Fotos leves, como as de presença, servem de miniatura para si mesmas.
  const leve = tipoDoArquivo(item.nome, item.mime) === "imagem" && item.tamanho < 400_000;
  if ((item.miniatura || leve) && !quebrou) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={enderecoDoArquivo(item.id, `?mini&v=${item.modificadoEm}`)} alt="" loading="lazy" draggable={false} onError={() => setQuebrou(true)} className={grande ? "w-full h-full object-cover" : "w-7 h-7 rounded-md object-cover"} />
    );
  }
  const [Icone, cor] = DESENHO[tipoDoArquivo(item.nome, item.mime)];
  return <Icone aria-hidden="true" className={`${t} ${cor}`} />;
}

type Rodar = (acao: Promise<Resposta<unknown>>) => Promise<boolean>;

export function JanelaNome({ titulo, inicial, botao, salvar, fechar }: { titulo: string; inicial: string; botao: string; salvar: (nome: string) => Promise<Resposta<unknown>>; fechar: (r?: Resposta<unknown>) => void }) {
  const [nome, setNome] = useState(inicial);
  const [erro, setErro] = useState("");
  const [indo, setIndo] = useState(false);
  return (
    <Janela titulo={titulo} fechar={() => fechar()}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setIndo(true);
          const r = await salvar(nome).catch(() => ({ ok: false as const, mensagem: "Sem conexão. Tente de novo." }));
          setIndo(false);
          if (r.ok) fechar(r);
          else setErro(r.mensagem);
        }}
      >
        <input
          autoFocus aria-label="Nome" value={nome} maxLength={180} onChange={(e) => setNome(e.target.value)} className={CAMPO}
          onFocus={(e) => { const p = inicial.lastIndexOf("."); e.target.setSelectionRange(0, p > 0 ? p : inicial.length); }}
        />
        <p role="alert" className="text-sm font-semibold text-terracotta min-h-6 mt-1.5">{erro}</p>
        <div className="flex gap-2.5 mt-2">
          <button disabled={indo || !nome.trim()} className={BOTAO}>{indo ? "Salvando…" : botao}</button>
          <button type="button" onClick={() => fechar()} className={BOTAO_CLARO}>Cancelar</button>
        </div>
      </form>
    </Janela>
  );
}

export function JanelaMover({ itens, mover, fechar }: { itens: ItemVisto[]; mover: (destino: string | null) => void; fechar: () => void }) {
  const [pastas, setPastas] = useState<{ id: string | null; nome: string; caminho: string[] }[] | null>(null);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [destino, setDestino] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    pastasDeDestino().then((r) => (r.ok ? setPastas(r.dados) : setErro(r.mensagem)), () => setErro("Sem conexão. Tente de novo."));
  }, []);
  // Esconde a própria pasta e o que está dentro dela.
  const proibidas = itens.filter((i) => i.pasta).map((i) => [...i.caminho, i.nome].join("/"));
  const visiveis = pastas?.filter((p) => {
    const c = [...p.caminho, p.nome].join("/");
    return !itens.some((i) => i.id === p.id) && !(p.id && proibidas.some((x) => c.startsWith(`${x}/`))) && c.toLowerCase().includes(busca.toLowerCase());
  });
  return (
    <Janela titulo={itens.length === 1 ? `Mover “${itens[0].nome}”` : `Mover ${itens.length} itens`} fechar={fechar}>
      <input aria-label="Procurar pasta" placeholder="Procurar pasta" value={busca} onChange={(e) => setBusca(e.target.value)} className={CAMPO} />
      <div role="radiogroup" aria-label="Pasta de destino" className="my-3 max-h-64 overflow-y-auto rounded-xl border border-border divide-y divide-border">
        {erro && <p className="p-3 text-sm text-terracotta">{erro}</p>}
        {!erro && !visiveis && <p className="p-3 text-sm text-ink-soft">Carregando pastas…</p>}
        {visiveis?.length === 0 && <p className="p-3 text-sm text-ink-soft">Nenhuma pasta disponível.</p>}
        {visiveis?.map((p) => (
          <label key={p.id ?? "raiz"} className={`flex items-center gap-2.5 px-3 py-2.5 text-sm cursor-pointer ${destino === p.id ? "bg-yellow/15" : "hover:bg-paper"}`}>
            <input type="radio" name="destino" checked={destino === p.id} onChange={() => setDestino(p.id)} />
            <span className="min-w-0"><span className="font-bold break-words">{p.nome}</span>{p.caminho.length > 0 && <span className="block text-xs text-ink-soft break-words">em {p.caminho.join(" / ")}</span>}</span>
          </label>
        ))}
      </div>
      <div className="flex gap-2.5">
        <button type="button" disabled={destino === undefined} onClick={() => mover(destino!)} className={BOTAO}>Mover para cá</button>
        <button type="button" onClick={fechar} className={BOTAO_CLARO}>Cancelar</button>
      </div>
    </Janela>
  );
}

const CARGO: Record<string, string> = { PROFESSOR: "Professor(a)", APOIO_PSICOSSOCIAL: "Apoio psicossocial", APOIO_PEDAGOGICO: "Apoio pedagógico", MONITOR: "Monitor(a)" };

function Papel({ rotulo, valor, mudar }: { rotulo: string; valor: string; mudar: (v: string) => void }) {
  return (
    <select aria-label={rotulo} value={valor} onChange={(e) => mudar(e.target.value)} className="rounded-xl border border-border-strong bg-surface px-2.5 py-1.5 text-sm">
      <option value="">Sem acesso</option>
      <option value="LEITOR">Pode ver</option>
      <option value="EDITOR">Pode editar</option>
    </select>
  );
}

export function JanelaCompartilhar({ item, rodar, fechar }: { item: ItemVisto; rodar: Rodar; fechar: () => void }) {
  const [dados, setDados] = useState<{ todos: string; equipe: { id: string; nome: string; role: string; papel: string }[] } | null>(null);
  const [erro, setErro] = useState("");
  const [indo, setIndo] = useState(false);
  useEffect(() => {
    partilhaDoItem(item.id).then((r) => (r.ok ? setDados(r.dados) : setErro(r.mensagem)), () => setErro("Sem conexão. Tente de novo."));
  }, [item.id]);
  return (
    <Janela titulo={`Compartilhar “${item.nome}”`} larga fechar={fechar}>
      <p className="text-sm text-ink-soft mb-4">A coordenação do núcleo sempre tem acesso. {item.pasta ? "O que estiver dentro da pasta segue a mesma permissão." : ""} Quem não entra no site nunca vê.</p>
      {erro && <p role="alert" className="text-sm text-terracotta mb-3">{erro}</p>}
      {!dados && !erro && <p className="text-sm text-ink-soft mb-3">Carregando equipe…</p>}
      {dados && (
        <ul className="divide-y divide-border rounded-xl border border-border mb-5">
          <li className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-paper">
            <span className="text-sm font-bold">Toda a equipe do núcleo</span>
            <Papel rotulo="Acesso de toda a equipe" valor={dados.todos} mudar={(todos) => setDados({ ...dados, todos })} />
          </li>
          {dados.equipe.length === 0 && <li className="px-3.5 py-2.5 text-sm text-ink-soft">Ainda não há outras pessoas na equipe.</li>}
          {dados.equipe.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="text-sm min-w-0"><span className="font-semibold break-words">{p.nome}</span><span className="block text-xs text-ink-soft">{CARGO[p.role] ?? p.role}</span></span>
              <Papel rotulo={`Acesso de ${p.nome}`} valor={p.papel} mudar={(papel) => setDados({ ...dados, equipe: dados.equipe.map((x) => (x.id === p.id ? { ...x, papel } : x)) })} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2.5">
        <button
          type="button" disabled={!dados || indo} className={BOTAO}
          onClick={async () => {
            setIndo(true);
            const ok = await rodar(compartilharDrive(item.id, dados!.todos, dados!.equipe.filter((p) => p.papel).map((p) => ({ id: p.id, papel: p.papel }))));
            setIndo(false);
            if (ok) fechar();
          }}
        >{indo ? "Salvando…" : "Salvar"}</button>
        <button type="button" onClick={fechar} className={BOTAO_CLARO}>Cancelar</button>
      </div>
    </Janela>
  );
}

type Detalhes = Extract<Awaited<ReturnType<typeof detalhesDrive>>, { ok: true }>["dados"];

export function JanelaDetalhes({ item, rodar, fechar }: { item: ItemVisto; rodar: Rodar; fechar: () => void }) {
  const [d, setD] = useState<Detalhes | null>(null);
  const [erro, setErro] = useState("");
  const [descricao, setDescricao] = useState(item.descricao ?? "");
  useEffect(() => {
    detalhesDrive(item.id).then((r) => (r.ok ? setD(r.dados) : setErro(r.mensagem)), () => setErro("Sem conexão. Tente de novo."));
  }, [item.id]);
  return (
    <Janela titulo={item.nome} larga fechar={fechar}>
      {erro && <p role="alert" className="text-sm text-terracotta mb-3">{erro}</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm mb-5">
        {!item.pasta && <><dt className="text-ink-soft">Tamanho</dt><dd className="font-semibold">{tamanhoLegivel(item.tamanho)}</dd></>}
        <dt className="text-ink-soft">Onde está</dt><dd className="font-semibold break-words">{item.caminho.join(" / ") || "Início do Drive"}</dd>
        <dt className="text-ink-soft">Criado por</dt><dd className="font-semibold">{d ? `${d.criadoPor}, ${dataCurta(d.criadoEm)}` : "…"}</dd>
        <dt className="text-ink-soft">Última mudança</dt><dd className="font-semibold">{d ? `${d.modificadoPor}, ${dataCurta(item.modificadoEm)}` : "…"}</dd>
      </dl>
      <label className="block text-sm font-bold mb-5">
        Descrição
        <textarea value={descricao} readOnly={item.nivel < 2} maxLength={2000} rows={2} onChange={(e) => setDescricao(e.target.value)} className={`${CAMPO} font-normal mt-1.5`} />
        {item.nivel >= 2 && descricao !== (item.descricao ?? "") && (
          <button type="button" className={`${BOTAO} mt-2`} onClick={() => rodar(descreverDrive(item.id, descricao))}>Salvar descrição</button>
        )}
      </label>
      {!item.pasta && (
        <section className="mb-5">
          <h3 className="text-sm font-bold mb-2">Versões anteriores</h3>
          {d?.versoes.length === 0 && <p className="text-sm text-ink-soft">Nenhuma. Ao enviar um arquivo com o mesmo nome, a versão antiga aparece aqui.</p>}
          <ul className="divide-y divide-border">
            {d?.versoes.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span className="flex-1 min-w-[180px]">{dataCurta(v.quando)}<span className="block text-xs text-ink-soft">{v.quem}, {tamanhoLegivel(v.tamanho)}</span></span>
                <a className="font-bold text-terracotta" href={enderecoDoArquivo(item.id, `?versao=${v.id}&baixar`)}>Baixar</a>
                {item.nivel >= 2 && <button type="button" className="font-bold text-terracotta" onClick={async () => { if (await rodar(restaurarVersao(item.id, v.id))) fechar(); }}>Usar esta</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mb-5">
        <h3 className="text-sm font-bold mb-2">Atividade</h3>
        {!d && !erro && <p className="text-sm text-ink-soft">Carregando…</p>}
        <ul className="space-y-1.5">{d?.atividades.map((a) => <li key={a.id} className="text-sm break-words">{a.texto}<span className="block text-xs text-ink-soft">{dataCurta(a.quando)}</span></li>)}</ul>
      </section>
      <button type="button" onClick={fechar} className={BOTAO_CLARO}>Fechar</button>
    </Janela>
  );
}
