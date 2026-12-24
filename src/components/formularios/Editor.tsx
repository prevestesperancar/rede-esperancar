"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, CirclePlus, Copy, GripVertical, Rows3, Trash2, X } from "lucide-react";
import { BarraFormato, CampoRico } from "@/components/formularios/CampoRico";
import { TextoRico } from "@/components/formularios/TextoRico";
import { EscolherCapa, ImagemCapa } from "@/components/formularios/Capa";
import { ENVIAR, INSCRICOES, TIPOS, podeDesviar, secoesDe, temLacuna, temOpcoes, type Campo, type TipoPergunta } from "@/lib/formularios";

const CARTAO = "bg-surface border border-border rounded-[14px] overflow-hidden";
const LINHA = "w-full bg-transparent border-b border-border-strong py-2 text-sm outline-none focus:border-yellow focus:border-b-2";
const AREA = `${LINHA} field-sizing-content resize-none`;
const BOTAO = "p-2 rounded-full text-ink-soft hover:bg-paper hover:text-ink disabled:opacity-30";
const novoId = () => crypto.randomUUID();
const PODE_SIGILO = ["texto", "textarea", "email", "data"];

function Opcoes({ campo, mudar }: { campo: Campo; mudar: (c: Partial<Campo>) => void }) {
  const opcoes = campo.opcoes ?? [];
  // Listas longas (bairros, municípios) são mais fáceis de editar como texto.
  const [emTexto, setEmTexto] = useState(opcoes.length > 15);
  const lista = useRef<HTMLDivElement>(null);
  const focar = (i: number) => requestAnimationFrame(() => lista.current?.querySelectorAll<HTMLTextAreaElement>("textarea")[i]?.focus());
  const trocar = (i: number, texto: string) => {
    const destinos = { ...campo.destinos };
    const regra = destinos[opcoes[i]];
    // Renomear a opção leva junto a regra dela.
    if (regra && opcoes.filter((o) => o === opcoes[i]).length === 1) { delete destinos[opcoes[i]]; destinos[texto] = regra; }
    mudar({ opcoes: opcoes.map((o, j) => (j === i ? texto : o)), destinos });
  };
  const adicionar = () => { mudar({ opcoes: [...opcoes, `Opção ${opcoes.length + 1}`] }); focar(opcoes.length); };
  const forma = campo.tipo === "radio" ? "rounded-full" : campo.tipo === "checkboxes" ? "rounded-[4px]" : "hidden";
  return (
    <div className="mt-4">
      {emTexto ? (
        <label className="block text-xs font-bold text-ink-soft">
          Uma opção por linha ({opcoes.filter((o) => o.trim()).length})
          <textarea rows={10} value={opcoes.join("\n")} onChange={(e) => mudar({ opcoes: e.target.value.split("\n") })} className="mt-1 w-full rounded-lg border border-border-strong bg-transparent p-3 text-sm font-normal text-ink outline-none focus:border-yellow" />
        </label>
      ) : (
        <div ref={lista} className="flex flex-col gap-1">
          {opcoes.map((o, i) => (
            <div key={i} className="flex items-center gap-3">
              <span aria-hidden="true" className={`w-[18px] h-[18px] shrink-0 border-2 border-border-strong ${forma}`} />
              {campo.tipo === "select" && <span className="text-sm text-ink-faint w-5 shrink-0">{i + 1}.</span>}
              <textarea
                rows={1} aria-label={`Opção ${i + 1}`} value={o} onFocus={(e) => e.target.select()} onChange={(e) => trocar(i, e.target.value.replace(/\n/g, " "))}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); adicionar(); } }}
                className={AREA}
              />
              <button type="button" aria-label={`Remover a opção ${i + 1}`} disabled={opcoes.length === 1} onClick={() => mudar({ opcoes: opcoes.filter((_, j) => j !== i) })} className={BOTAO}><X className="w-4 h-4" aria-hidden="true" /></button>
            </div>
          ))}
          {campo.outro && (
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className={`w-[18px] h-[18px] shrink-0 border-2 border-border-strong ${forma}`} />
              <span className="flex-1 py-2 text-sm text-ink-faint">Outro… (a pessoa escreve)</span>
              <button type="button" aria-label="Remover “Outro”" onClick={() => mudar({ outro: false })} className={BOTAO}><X className="w-4 h-4" aria-hidden="true" /></button>
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm font-bold">
        {!emTexto && <button type="button" onClick={adicionar} className="py-1 text-teal">Adicionar opção</button>}
        {campo.tipo !== "select" && !campo.outro && <button type="button" onClick={() => mudar({ outro: true })} className="py-1 text-teal">Adicionar “Outro”</button>}
        <button type="button" onClick={() => { if (emTexto) mudar({ opcoes: opcoes.filter((o) => o.trim()) }); setEmTexto(!emTexto); }} className="py-1 text-ink-soft">{emTexto ? "Editar uma a uma" : "Editar como lista de texto"}</button>
      </div>
    </div>
  );
}

function Regras({ campo, seguintes, mudar }: { campo: Campo; seguintes: { id: string; nome: string }[]; mudar: (c: Partial<Campo>) => void }) {
  const [aberto, setAberto] = useState(!!campo.destinoPadrao || Object.keys(campo.destinos ?? {}).length > 0);
  const regras = Object.entries(campo.destinos ?? {});
  const livres = [...new Set((campo.opcoes ?? []).filter((o) => o.trim() && !Object.hasOwn(campo.destinos ?? {}, o)))];
  const seletor = "min-w-0 max-w-full rounded-lg border border-border-strong bg-surface px-2 py-2 text-sm outline-none focus:border-yellow";
  const alvos = (
    <>
      {seguintes.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
      <option value={ENVIAR}>Enviar o formulário</option>
    </>
  );
  if (!aberto) return <button type="button" onClick={() => setAberto(true)} className="mt-3 text-sm font-bold text-ink-soft">Ir para uma seção conforme a resposta</button>;
  return (
    <div className="mt-4 rounded-lg bg-paper p-4 flex flex-col gap-3 text-sm">
      <div className="font-bold">Ir para uma seção conforme a resposta</div>
      {regras.map(([o, d]) => (
        <div key={o} className="flex flex-wrap items-center gap-2">
          Quem escolher <strong className="break-words min-w-0">{o || "(vazio)"}</strong> vai para
          <select aria-label={`Seção para ${o}`} value={d} onChange={(e) => mudar({ destinos: { ...campo.destinos, [o]: e.target.value } })} className={seletor}>
            {![ENVIAR, ...seguintes.map((s) => s.id)].includes(d) && <option value={d}>Escolha a seção</option>}
            {alvos}
          </select>
          <button type="button" aria-label={`Remover a regra de ${o}`} onClick={() => { const r = { ...campo.destinos }; delete r[o]; mudar({ destinos: r }); }} className={BOTAO}><X className="w-4 h-4" aria-hidden="true" /></button>
        </div>
      ))}
      {livres.length > 0 && (
        <select aria-label="Adicionar regra para uma opção" value="" onChange={(e) => mudar({ destinos: { ...campo.destinos, [e.target.value]: seguintes[0]?.id ?? ENVIAR } })} className={`${seletor} self-start`}>
          <option value="">+ Regra para a opção…</option>
          {livres.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {regras.length ? "Nas outras respostas, ir para" : "Depois desta pergunta, ir para"}
        <select aria-label="Seção para as outras respostas" value={campo.destinoPadrao ?? ""} onChange={(e) => mudar({ destinoPadrao: e.target.value || undefined })} className={seletor}>
          <option value="">Próxima seção</option>
          {alvos}
        </select>
      </div>
      <button type="button" onClick={() => { mudar({ destinos: undefined, destinoPadrao: undefined }); setAberto(false); }} className="self-start font-bold text-ink-soft">Remover as regras</button>
    </div>
  );
}

const EXEMPLO: Partial<Record<Campo["tipo"], string>> = {
  texto: "Texto de resposta curta", textarea: "Texto de resposta longa", email: "E-mail da pessoa", data: "Dia, mês e ano", hora: "Horário", arquivo: "A pessoa envia uma foto ou PDF de até 10 MB", checkbox: "Sim ou Não",
};

export function Editor({ formularioId, inicial }: { formularioId: string; inicial: { titulo: string; descricao: string; mensagemFinal: string; inscricao: string | null; capaUrl: string | null; campos: Campo[] } }) {
  const router = useRouter();
  const [f, setF] = useState(inicial);
  const [ativo, setAtivo] = useState<string | null>(null);
  const [sujo, setSujo] = useState(false);
  const [aviso, setAviso] = useState<{ erro: boolean; texto: string } | null>(null);
  const [arrastado, setArrastado] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const versao = useRef(0);

  useEffect(() => {
    if (!sujo) return;
    const segurar = (e: BeforeUnloadEvent) => e.preventDefault();
    // Os links do site trocam de tela sem recarregar, então precisam da própria confirmação.
    const link = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[href]");
      if (a && a.getAttribute("target") !== "_blank" && !confirm("Sair sem salvar as mudanças do formulário?")) { e.preventDefault(); e.stopPropagation(); }
    };
    addEventListener("beforeunload", segurar);
    document.addEventListener("click", link, true);
    return () => { removeEventListener("beforeunload", segurar); document.removeEventListener("click", link, true); };
  }, [sujo]);

  const alterar = (parte: Partial<typeof f>) => { versao.current++; setF((a) => ({ ...a, ...parte })); setSujo(true); setAviso(null); };
  const mudar = (id: string, parte: Partial<Campo>) => alterar({ campos: f.campos.map((c) => (c.id === id ? { ...c, ...parte } : c)) });
  const inserir = (novo: Campo, depoisDe: string | null) => {
    const i = depoisDe ? f.campos.findIndex((c) => c.id === depoisDe) + 1 : f.campos.length;
    alterar({ campos: [...f.campos.slice(0, i), novo, ...f.campos.slice(i)] });
    setAtivo(novo.id);
    requestAnimationFrame(() => document.getElementById(`c-${novo.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };
  const mover = (id: string, para: number) => {
    const de = f.campos.findIndex((c) => c.id === id);
    if (de < 0 || para < 0 || para >= f.campos.length || de === para) return;
    const resto = f.campos.filter((c) => c.id !== id);
    resto.splice(para, 0, f.campos[de]);
    alterar({ campos: resto });
  };
  const trocarTipo = (c: Campo, tipo: TipoPergunta) => {
    const novo = { ...c, tipo };
    mudar(c.id, { tipo, opcoes: temOpcoes(novo) ? (c.opcoes?.length ? c.opcoes : ["Opção 1"]) : undefined, ...(podeDesviar(novo) ? {} : { destinos: undefined, destinoPadrao: undefined }), ...(tipo === "select" || !temOpcoes(novo) ? { outro: undefined } : {}), ...(PODE_SIGILO.includes(tipo) ? {} : { sigiloso: undefined }) });
  };
  const gravar = async (): Promise<boolean> => {
    const enviada = versao.current;
    try {
      const resposta = await fetch("/api/formularios/salvar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ formularioId, dados: f }) });
      const r = (await resposta.json()) as { erro?: string };
      if (r.erro) {
        setAviso({ erro: true, texto: r.erro });
        return false;
      }
      if (versao.current === enviada) setSujo(false);
      setAviso({ erro: false, texto: "Mudanças salvas." });
      router.refresh();
      return true;
    } catch {
      setAviso({ erro: true, texto: "Não foi possível salvar: confira a internet e tente de novo. Suas mudanças continuam aqui." });
      return false;
    }
  };
  const salvar = () => iniciar(async () => { await gravar(); });

  useEffect(() => {
    if (!sujo) return;
    const antesDeAbrir = (e: Event) => { (e as CustomEvent<Promise<boolean>[]>).detail.push(gravar()); };
    addEventListener("formulario-abrir", antesDeAbrir);
    return () => removeEventListener("formulario-abrir", antesDeAbrir);
  });

  const secoes = f.campos.filter((c) => c.tipo === "secao");
  const total = secoesDe(f.campos).length;
  const primeiraEhSecao = f.campos[0]?.tipo === "secao";
  const numero = (id: string) => secoes.findIndex((s) => s.id === id) + (primeiraEhSecao ? 1 : 2);
  const adicionar = (depois: string | null) => (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => inserir({ id: novoId(), label: "", tipo: "radio", obrigatorio: false, opcoes: ["Opção 1"] }, depois)} className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-bold hover:border-ink"><CirclePlus className="w-4 h-4" aria-hidden="true" />Adicionar pergunta</button>
      <button type="button" onClick={() => inserir({ id: novoId(), label: "Seção sem título", tipo: "secao", obrigatorio: false }, depois)} className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-bold hover:border-ink"><Rows3 className="w-4 h-4" aria-hidden="true" />Adicionar seção</button>
    </div>
  );

  return (
    <div className="max-w-[760px] mx-auto flex flex-col gap-3">
      <div className="sticky top-2 z-20 flex flex-wrap items-center gap-3 rounded-full border border-border bg-surface pl-5 pr-2 py-2 shadow-[0_6px_18px_-12px_rgba(20,22,31,0.4)]">
        <p role="status" className={`flex-1 min-w-[150px] text-sm font-semibold ${aviso?.erro ? "text-terracotta" : "text-ink-soft"}`}>{aviso?.texto ?? (sujo ? "Há mudanças não salvas." : "Clique em uma pergunta para editar.")}</p>
        <BarraFormato avisar={(texto) => setAviso({ erro: true, texto })} />
        <button type="button" onClick={salvar} disabled={salvando || !sujo} className="font-extrabold text-sm px-5 py-2.5 rounded-full bg-yellow text-yellow-ink disabled:opacity-50">{salvando ? "Salvando…" : "Salvar"}</button>
      </div>

      {f.capaUrl && <ImagemCapa url={f.capaUrl} />}
      <div className={CARTAO}>
        <div aria-hidden="true" className="h-2.5 bg-yellow" />
        <EscolherCapa formularioId={formularioId} url={f.capaUrl} mudar={(capaUrl) => alterar({ capaUrl })} />
        <div className="p-5 sm:p-6 flex flex-col gap-2">
          <textarea rows={1} aria-label="Título do formulário" placeholder="Título do formulário" value={f.titulo} onChange={(e) => alterar({ titulo: e.target.value.replace(/\n/g, " ") })} className={`${AREA} font-display !text-2xl`} />
          <CampoRico rotulo="Descrição do formulário" dica="Descrição do formulário" valor={f.descricao} mudar={(descricao) => alterar({ descricao })} className={LINHA} />
        </div>
      </div>

      {f.campos.map((c, i) => {
        const aberto = ativo === c.id;
        const secao = c.tipo === "secao";
        const seguintes = f.campos.slice(i + 1).filter((x) => x.tipo === "secao").map((s) => ({ id: s.id, nome: `Seção ${numero(s.id)}: ${s.label.slice(0, 60)}` }));
        const comRegra = Object.keys(c.destinos ?? {}).length > 0 || c.destinoPadrao;
        return (
          <div
            key={c.id} id={`c-${c.id}`}
            onDragOver={(e) => { if (arrastado) { e.preventDefault(); if (arrastado !== c.id) mover(arrastado, i); } }}
            className={`${CARTAO} scroll-mt-20 ${secao ? "mt-5" : ""} ${aberto ? "border-l-[6px] border-l-teal" : ""} ${arrastado === c.id ? "opacity-50" : ""}`}
          >
            {secao && <div className="bg-yellow text-yellow-ink text-xs font-extrabold px-5 sm:px-6 py-2">Seção {numero(c.id)} de {total}</div>}
            <div
              draggable onDragStart={(e) => { setArrastado(c.id); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setArrastado(null)}
              title="Arraste para mudar a ordem" className="flex justify-center py-1 cursor-grab text-ink-faint"
            ><GripVertical className="w-4 h-4 rotate-90" aria-hidden="true" /></div>

            {!aberto ? (
              <button type="button" onClick={() => setAtivo(c.id)} className="block w-full text-left px-5 sm:px-6 pb-5">
                <span className={`block whitespace-pre-line break-words ${secao ? "text-lg font-extrabold" : "text-[15px] font-medium"}`}>{c.label ? <TextoRico texto={c.label} semLink /> : "Pergunta sem texto"}{c.obrigatorio && <span className="text-terracotta"> *</span>}</span>
                {c.ajuda && <span className="block text-sm text-ink-soft whitespace-pre-line mt-1 break-words"><TextoRico texto={c.ajuda} semLink /></span>}
                {!secao && (
                  <span className="block mt-3 text-sm text-ink-soft">
                    {temOpcoes(c) ? (
                      <>
                        {(c.opcoes ?? []).slice(0, 6).map((o, j) => (
                          <span key={j} className="flex gap-3 py-1"><span aria-hidden="true" className={`mt-0.5 w-4 h-4 shrink-0 border-2 border-border-strong ${c.tipo === "radio" ? "rounded-full" : c.tipo === "checkboxes" ? "rounded-[4px]" : "hidden"}`} />{o}</span>
                        ))}
                        {(c.opcoes?.length ?? 0) > 6 && <span className="block py-1 text-ink-faint">e mais {c.opcoes!.length - 6} opções</span>}
                        {c.outro && <span className="block py-1 text-ink-faint">Outro…</span>}
                      </>
                    ) : <span className="text-ink-faint">{EXEMPLO[c.tipo]}</span>}
                  </span>
                )}
                {temLacuna(c) && <span className="block mt-3 text-xs font-bold text-terracotta">Falta completar o trecho entre colchetes antes de abrir</span>}
                {(comRegra || c.sigiloso) && <span className="block mt-3 text-xs font-bold text-teal">{[comRegra && "Muda de seção conforme a resposta", c.sigiloso && "Dado sigiloso"].filter(Boolean).join(" · ")}</span>}
              </button>
            ) : (
              <div className="px-5 sm:px-6 pb-3">
                <div className="flex flex-col sm:flex-row gap-3 sm:items-start">
                  {secao ? (
                    <textarea rows={1} autoFocus aria-label="Título da seção" placeholder="Título da seção" value={c.label} onChange={(e) => mudar(c.id, { label: e.target.value })} className={`${AREA} rounded-t-lg bg-paper !px-3 !py-3 font-bold`} />
                  ) : (
                    <CampoRico focar rotulo="Pergunta" dica="Pergunta" valor={c.label} mudar={(label) => mudar(c.id, { label })} className={`${LINHA} min-w-0 rounded-t-lg bg-paper !px-3 !py-3 !text-[15px] font-medium`} />
                  )}
                  {!secao && (
                    <select aria-label="Tipo da pergunta" value={c.tipo} onChange={(e) => trocarTipo(c, e.target.value as TipoPergunta)} className="sm:w-[210px] shrink-0 rounded-lg border border-border-strong bg-surface px-3 py-3 text-sm font-semibold outline-none focus:border-yellow">
                      {Object.entries(TIPOS).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                    </select>
                  )}
                </div>
                <CampoRico rotulo="Descrição" dica="Descrição (opcional)" valor={c.ajuda ?? ""} mudar={(ajuda) => mudar(c.id, { ajuda })} className={`${LINHA} mt-2`} />
                {temOpcoes(c) ? <Opcoes key={c.tipo} campo={c} mudar={(x) => mudar(c.id, x)} /> : !secao && <p className="mt-4 text-sm text-ink-faint border-b border-dashed border-border-strong pb-2">{EXEMPLO[c.tipo]}</p>}
                {podeDesviar(c) && <Regras campo={c} seguintes={seguintes} mudar={(x) => mudar(c.id, x)} />}
                <div className="mt-5 pt-2 border-t border-border flex flex-wrap items-center justify-end gap-1">
                  <button type="button" aria-label="Mover para cima" title="Mover para cima" disabled={i === 0} onClick={() => mover(c.id, i - 1)} className={BOTAO}><ArrowUp className="w-[18px] h-[18px]" aria-hidden="true" /></button>
                  <button type="button" aria-label="Mover para baixo" title="Mover para baixo" disabled={i === f.campos.length - 1} onClick={() => mover(c.id, i + 1)} className={BOTAO}><ArrowDown className="w-[18px] h-[18px]" aria-hidden="true" /></button>
                  {!secao && <button type="button" aria-label="Duplicar" title="Duplicar" onClick={() => inserir({ ...c, id: novoId() }, c.id)} className={BOTAO}><Copy className="w-[18px] h-[18px]" aria-hidden="true" /></button>}
                  <button type="button" aria-label="Excluir" title={secao ? "Excluir a seção (as perguntas ficam)" : "Excluir"} onClick={() => { alterar({ campos: f.campos.filter((x) => x.id !== c.id) }); setAtivo(null); }} className={BOTAO}><Trash2 className="w-[18px] h-[18px]" aria-hidden="true" /></button>
                  {PODE_SIGILO.includes(c.tipo) && <label className="flex items-center gap-2 ml-2 pl-3 border-l border-border text-sm cursor-pointer" title="Fica embaralhado no banco de dados e escondido na tabela de respostas">Sigiloso <input type="checkbox" checked={!!c.sigiloso} onChange={(e) => mudar(c.id, { sigiloso: e.target.checked })} className="w-[18px] h-[18px] accent-[var(--teal)]" /></label>}
                  {!secao && <label className="flex items-center gap-2 ml-2 pl-3 border-l border-border text-sm cursor-pointer">Obrigatória <input type="checkbox" checked={c.obrigatorio} onChange={(e) => mudar(c.id, { obrigatorio: e.target.checked })} className="w-[18px] h-[18px] accent-[var(--teal)]" /></label>}
                </div>
              </div>
            )}
            {aberto && <div className="bg-paper border-t border-border px-5 sm:px-6 py-3">{adicionar(c.id)}</div>}
          </div>
        );
      })}

      <div className="mt-2">{adicionar(null)}</div>

      <div className={`${CARTAO} p-5 sm:p-6 mt-5`}>
        <label className="block text-sm font-bold">
          Para onde vão as respostas
          <select value={f.inscricao ?? ""} onChange={(e) => alterar({ inscricao: e.target.value || null })} className="mt-2 mb-1 block w-full sm:w-auto rounded-lg border border-border-strong bg-surface px-3 py-3 text-sm font-semibold outline-none focus:border-yellow">
            <option value="">Só para a aba Respostas</option>
            {Object.entries(INSCRICOES).map(([id, nome]) => <option key={id} value={id}>{nome}: também em Inscrições</option>)}
          </select>
          <span className="block mb-6 text-xs font-normal text-ink-soft">Em Gestão acadêmica, Inscrições, você filtra, aprova e avisa por e-mail quem foi selecionado.</span>
        </label>
        <div className="text-sm font-bold">
          Mensagem depois do envio
          <CampoRico rotulo="Mensagem depois do envio" dica="Sua resposta foi registrada. Obrigado por responder!" valor={f.mensagemFinal} mudar={(mensagemFinal) => alterar({ mensagemFinal })} className={`${LINHA} font-normal`} />
        </div>
      </div>
    </div>
  );
}
