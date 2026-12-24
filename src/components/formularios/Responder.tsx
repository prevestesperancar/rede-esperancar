"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { FileText, LoaderCircle, Upload, X } from "lucide-react";
import { ImagemCapa } from "@/components/formularios/Capa";
import { TextoRico } from "@/components/formularios/TextoRico";
import { semFormato } from "@/lib/texto-rico";
import { TAMANHO_MAXIMO_ANEXO, erroDaResposta, proximaSecao, secoesDe, type Campo } from "@/lib/formularios";

type Anexo = { bilhete: string; nome: string };
type Estado = Record<string, string | string[] | Anexo | undefined>;
const CARTAO = "bg-surface border border-border rounded-[14px] px-5 py-5 sm:px-6";
const LINHA = "w-full bg-transparent border-b border-border-strong py-2 text-base sm:text-sm outline-none focus:border-yellow focus:border-b-2 transition-colors";

// Fotos de documentos saem do celular com vários MB: reduz antes de enviar, ainda legível.
async function reduzir(arquivo: File): Promise<Blob> {
  if (!arquivo.type.startsWith("image/")) return arquivo;
  try {
    const img = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, 2200 / Math.max(img.width, img.height));
    const tela = document.createElement("canvas");
    tela.width = Math.round(img.width * escala);
    tela.height = Math.round(img.height * escala);
    const ctx = tela.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, tela.width, tela.height);
    ctx.drawImage(img, 0, 0, tela.width, tela.height);
    return (await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", 0.85))) ?? arquivo;
  } catch {
    return arquivo;
  }
}

function EnviarAnexo({ formularioId, campo, valor, previa, mudar, ocupar, rotulo }: { formularioId: string; campo: Campo; valor?: Anexo; previa: boolean; mudar: (v?: Anexo) => void; ocupar: (n: number) => void; rotulo: string }) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const enviar = async (arquivo?: File) => {
    if (!arquivo) return;
    setErro(null);
    if (previa) return setErro("Na prévia os arquivos não são enviados.");
    setEnviando(true);
    ocupar(1);
    try {
      const corpo = await reduzir(arquivo);
      if (corpo.size > TAMANHO_MAXIMO_ANEXO) throw new Error("O arquivo pode ter até 10 MB.");
      const mime = corpo.type;
      const r = await fetch("/api/formularios/envio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ formularioId, campoId: campo.id, nome: arquivo.name.slice(-200), mime, tamanho: corpo.size }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro);
      const envio = await fetch(d.url, { method: "PUT", headers: { "Content-Type": mime }, body: corpo });
      if (!envio.ok) throw new Error("O arquivo não chegou inteiro. Tente de novo.");
      mudar({ bilhete: d.bilhete, nome: arquivo.name });
    } catch (e) {
      setErro(e instanceof TypeError ? "Sem conexão. Tente de novo." : (e as Error).message);
    }
    ocupar(-1);
    setEnviando(false);
  };
  if (valor) {
    return (
      <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-border-strong pl-4 pr-2 py-1.5 text-sm font-semibold">
        <FileText className="w-4 h-4 shrink-0 text-teal" aria-hidden="true" />
        <span className="truncate">{valor.nome}</span>
        <button type="button" aria-label={`Remover ${valor.nome}`} onClick={() => mudar(undefined)} className="p-1.5 rounded-full hover:bg-paper"><X className="w-4 h-4" aria-hidden="true" /></button>
      </div>
    );
  }
  return (
    <div>
      <label className="relative inline-flex items-center gap-2 rounded-full border border-border-strong px-4 py-2.5 text-sm font-bold cursor-pointer hover:border-ink focus-within:ring-2 focus-within:ring-yellow/50">
        {enviando ? <LoaderCircle className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Upload className="w-4 h-4" aria-hidden="true" />}
        {enviando ? "Enviando…" : "Adicionar arquivo"}
        <input type="file" aria-label={rotulo} accept="application/pdf,image/jpeg,image/png" disabled={enviando} onChange={(e) => { enviar(e.target.files?.[0]); e.target.value = ""; }} className="absolute inset-0 opacity-0 cursor-pointer" />
      </label>
      <p className="text-xs text-ink-faint mt-2">Foto (JPG ou PNG) ou PDF de até 10 MB.</p>
      {erro && <p role="alert" className="text-sm text-terracotta font-semibold mt-2">{erro}</p>}
    </div>
  );
}

function Pergunta({ formularioId, campo, valor, erro, previa, mudar, ocupar }: { formularioId: string; campo: Campo; valor: Estado[string]; erro?: string; previa: boolean; mudar: (v: Estado[string]) => void; ocupar: (n: number) => void }) {
  const opcoes = campo.tipo === "checkbox" ? ["Sim", "Não"] : (campo.opcoes ?? []);
  const multipla = campo.tipo === "checkboxes";
  const marcadas = Array.isArray(valor) ? valor : typeof valor === "string" && valor ? [valor] : [];
  const textoOutro = marcadas.find((m) => !opcoes.includes(m));
  const [outroAberto, setOutroAberto] = useState(textoOutro !== undefined);
  const texto = typeof valor === "string" ? valor : "";
  const titulo = `t-${campo.id}`;
  const comum = { "aria-labelledby": titulo, "aria-invalid": !!erro, "aria-describedby": erro ? `e-${campo.id}` : undefined };
  const marcar = (o: string) => {
    if (multipla) return mudar(marcadas.includes(o) ? marcadas.filter((m) => m !== o) : [...marcadas, o]);
    setOutroAberto(false);
    mudar(o);
  };
  const escreverOutro = (t: string) => mudar(multipla ? [...marcadas.filter((m) => opcoes.includes(m)), ...(t ? [t] : [])] : t);
  const marca = `mt-0.5 w-5 h-5 shrink-0 accent-[var(--teal)]`;

  return (
    <div id={`p-${campo.id}`} className={`${CARTAO} scroll-mt-4 ${erro ? "border-terracotta" : ""}`}>
      <div id={titulo} className="text-[15px] font-medium whitespace-pre-line leading-snug break-words">
        <TextoRico texto={campo.label} />
        {campo.obrigatorio && <span className="text-terracotta" aria-label="obrigatória"> *</span>}
      </div>
      {campo.ajuda && <p className="text-sm text-ink-soft whitespace-pre-line mt-1 break-words"><TextoRico texto={campo.ajuda} /></p>}
      <div className="mt-4">
        {campo.tipo === "texto" && <input {...comum} value={texto} maxLength={2000} placeholder="Sua resposta" onChange={(e) => mudar(e.target.value)} className={LINHA} />}
        {campo.tipo === "email" && <input {...comum} type="email" autoComplete="email" inputMode="email" value={texto} placeholder="Seu e-mail" onChange={(e) => mudar(e.target.value)} className={LINHA} />}
        {campo.tipo === "textarea" && <textarea {...comum} rows={3} value={texto} maxLength={10_000} placeholder="Sua resposta" onChange={(e) => mudar(e.target.value)} className={`${LINHA} field-sizing-content resize-none`} />}
        {campo.tipo === "data" && <input {...comum} type="date" value={texto} max="9999-12-31" onChange={(e) => mudar(e.target.value)} className={`${LINHA} max-w-[200px]`} />}
        {campo.tipo === "hora" && <input {...comum} type="time" value={texto} onChange={(e) => mudar(e.target.value)} className={`${LINHA} max-w-[160px]`} />}
        {campo.tipo === "select" && (
          <select {...comum} value={texto} onChange={(e) => mudar(e.target.value)} className="w-full sm:w-auto sm:min-w-[260px] max-w-full rounded-lg border border-border-strong bg-surface px-3 py-3 text-base sm:text-sm outline-none focus:border-yellow">
            <option value="">Escolher</option>
            {opcoes.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        )}
        {["radio", "checkboxes", "checkbox"].includes(campo.tipo) && (
          <div role={multipla ? "group" : "radiogroup"} {...comum} className="flex flex-col gap-1">
            {opcoes.map((o) => (
              <label key={o} className="flex items-start gap-3 py-1.5 text-sm cursor-pointer">
                <input type={multipla ? "checkbox" : "radio"} name={campo.id} checked={marcadas.includes(o)} onChange={() => marcar(o)} className={marca} />
                <span className="whitespace-pre-line pt-px min-w-0 break-words">{o}</span>
              </label>
            ))}
            {campo.outro && (
              <div className="flex items-center gap-3 py-1.5 text-sm">
                <label className="flex items-center gap-3 shrink-0 cursor-pointer">
                  <input type={multipla ? "checkbox" : "radio"} name={campo.id} checked={outroAberto} onChange={(e) => { setOutroAberto(e.target.checked); escreverOutro(""); }} className={marca} />
                  Outro:
                </label>
                <input aria-label="Outro: escreva sua resposta" value={outroAberto ? (textoOutro ?? "") : ""} maxLength={2000} onFocus={() => { if (!outroAberto) { setOutroAberto(true); escreverOutro(""); } }} onChange={(e) => escreverOutro(e.target.value)} className={`${LINHA} py-1`} />
              </div>
            )}
            {!campo.obrigatorio && !multipla && (marcadas.length > 0 || outroAberto) && <button type="button" onClick={() => { setOutroAberto(false); mudar(undefined); }} className="self-end text-xs font-bold text-ink-soft hover:text-ink">Limpar seleção</button>}
          </div>
        )}
        {campo.tipo === "arquivo" && <EnviarAnexo formularioId={formularioId} campo={campo} rotulo={semFormato(campo.label)} previa={previa} valor={valor && typeof valor === "object" && !Array.isArray(valor) ? valor : undefined} mudar={mudar} ocupar={ocupar} />}
      </div>
      {erro && <p id={`e-${campo.id}`} role="alert" className="text-sm text-terracotta font-semibold mt-3">{erro}</p>}
    </div>
  );
}

export function Responder({ formularioId, titulo, capaUrl, descricao, campos, previa = false }: { formularioId: string; capaUrl: string | null; titulo: string; descricao: string | null; campos: Campo[]; previa?: boolean }) {
  const router = useRouter();
  const secoes = secoesDe(campos);
  const [caminho, setCaminho] = useState([0]);
  const [respostas, setRespostas] = useState<Estado>({});
  const [erros, setErros] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [subindo, setSubindo] = useState(0);
  const [versao, setVersao] = useState(0);
  const [enviando, iniciar] = useTransition();
  const topo = useRef<HTMLDivElement>(null);

  const atual = caminho.at(-1)!;
  const secao = secoes[atual];
  const proxima = proximaSecao(secoes, atual, respostas);
  const subir = () => requestAnimationFrame(() => topo.current?.scrollIntoView({ block: "start" }));
  const mostrar = (novos: Record<string, string>) => {
    setErros(novos);
    const primeiro = secao.campos.find((c) => novos[c.id]);
    if (primeiro) requestAnimationFrame(() => document.getElementById(`p-${primeiro.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };

  const avancar = () => {
    setAviso(null);
    if (subindo > 0) return setAviso("Espere o arquivo terminar de enviar.");
    const novos = Object.fromEntries(secao.campos.flatMap((c) => { const e = erroDaResposta(c, respostas[c.id]); return e ? [[c.id, e]] : []; }));
    mostrar(novos);
    if (Object.keys(novos).length) return;
    if (proxima !== null) {
      setCaminho([...caminho, proxima]);
      return subir();
    }
    if (previa) return setAviso("Esta é a prévia: tudo certo, mas nada foi enviado.");
    iniciar(async () => {
      const envio = Object.fromEntries(Object.entries(respostas).map(([k, v]) => [k, v && typeof v === "object" && !Array.isArray(v) ? v.bilhete : v]));
      try {
        const resposta = await fetch("/api/formularios/responder", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ formularioId, respostas: envio }) });
        const r = (await resposta.json()) as { erro?: string; erros?: Record<string, string> };
        if (!r.erro) return router.push(`/formularios/${formularioId}/enviado`);
        if (r.erros) mostrar(r.erros);
        setAviso(r.erro);
      } catch {
        setAviso("Sem conexão. Suas respostas continuam aqui: tente de novo.");
      }
    });
  };

  return (
    <div ref={topo} className="flex flex-col gap-3 scroll-mt-4">
      {capaUrl && <ImagemCapa url={capaUrl} />}
      <div className="bg-surface border border-border rounded-[14px] overflow-hidden">
        <div aria-hidden="true" className="h-2.5 bg-yellow" />
        <div className="px-5 py-5 sm:px-6">
          <h1 className="font-display text-[1.6rem] sm:text-3xl leading-tight break-words">{titulo}</h1>
          {caminho.length === 1 && descricao && <p className="text-sm text-ink-soft whitespace-pre-line mt-3 break-words"><TextoRico texto={descricao} /></p>}
          {secao.campos.some((c) => c.obrigatorio) && <p className="text-xs text-terracotta font-semibold mt-4 pt-4 border-t border-border">* Indica uma pergunta obrigatória</p>}
        </div>
      </div>

      {secao.titulo && (
        <div className="bg-surface border border-border rounded-[14px] overflow-hidden">
          <h2 className="bg-yellow text-yellow-ink font-extrabold px-5 sm:px-6 py-2.5">{secao.titulo}</h2>
          {secao.ajuda && <p className="text-sm text-ink-soft whitespace-pre-line px-5 sm:px-6 py-4 break-words"><TextoRico texto={secao.ajuda} /></p>}
        </div>
      )}

      {secao.campos.map((c) => (
        <Pergunta
          key={`${versao}-${c.id}`} formularioId={formularioId} campo={c} valor={respostas[c.id]} erro={erros[c.id]} previa={previa} ocupar={(n) => setSubindo((s) => s + n)}
          mudar={(v) => { setRespostas((r) => ({ ...r, [c.id]: v })); setErros((e) => { const resto = { ...e }; delete resto[c.id]; return resto; }); }}
        />
      ))}

      {aviso && <p role="alert" className="text-sm font-semibold text-terracotta px-1">{aviso}</p>}

      <div className="flex flex-wrap items-center gap-3 mt-2">
        {caminho.length > 1 && <button type="button" disabled={enviando} onClick={() => { setAviso(null); setErros({}); setCaminho(caminho.slice(0, -1)); subir(); }} className="font-bold text-sm px-5 py-3 rounded-full border border-border-strong bg-surface disabled:opacity-60">Voltar</button>}
        <button type="button" disabled={enviando} onClick={avancar} className="font-extrabold text-sm px-6 py-3 rounded-full bg-yellow text-yellow-ink disabled:opacity-60">{proxima !== null ? "Avançar" : enviando ? "Enviando…" : "Enviar"}</button>
        {secoes.length > 1 && (
          <div className="flex items-center gap-2 text-xs text-ink-soft">
            <div className="w-24 h-2 rounded-full bg-border overflow-hidden"><div className="h-full bg-teal" style={{ width: `${((atual + 1) / secoes.length) * 100}%` }} /></div>
            Página {atual + 1} de {secoes.length}
          </div>
        )}
        <button
          type="button" disabled={enviando || subindo > 0}
          onClick={() => { if (!confirm("Limpar todas as respostas deste formulário?")) return; setRespostas({}); setErros({}); setAviso(null); setCaminho([0]); setVersao((v) => v + 1); subir(); }}
          className="ml-auto text-sm font-bold text-ink-soft hover:text-ink"
        >
          Limpar formulário
        </button>
      </div>
      <p className="text-xs text-ink-faint mt-2">Nunca envie senhas por este formulário.</p>
    </div>
  );
}
