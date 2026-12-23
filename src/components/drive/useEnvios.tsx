"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, X } from "lucide-react";
import { Janela, BOTAO, BOTAO_CLARO } from "@/components/drive/Janela";

export type ArquivoComCaminho = { arquivo: File; pastas: string[] };
type Envio = { id: number; nome: string; progresso: number; estado: "fila" | "enviando" | "pronto" | "erro" | "cancelado"; erro?: string };
type Escolha = "substituir" | "manter" | "pular";

const TIPOS: Record<string, string> = { pdf: "application/pdf", txt: "text/plain", md: "text/plain", csv: "text/csv", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", mp4: "video/mp4", mp3: "audio/mpeg" };
const tipoDe = (f: File) => f.type.split(";")[0] || TIPOS[f.name.split(".").pop()?.toLowerCase() ?? ""] || "application/octet-stream";

async function pedir(corpo: object) {
  const r = await fetch("/api/drive/envio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro ?? "Não foi possível enviar.");
  return d;
}

// Miniatura leve, para a grade não baixar a foto inteira.
async function miniatura(f: File): Promise<Blob | null> {
  try {
    const img = await createImageBitmap(f);
    const escala = Math.min(1, 400 / Math.max(img.width, img.height));
    const tela = document.createElement("canvas");
    tela.width = Math.max(1, Math.round(img.width * escala));
    tela.height = Math.max(1, Math.round(img.height * escala));
    tela.getContext("2d")!.drawImage(img, 0, 0, tela.width, tela.height);
    img.close();
    const b = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/webp", 0.75));
    return b?.type === "image/webp" ? b : null;
  } catch {
    return null;
  }
}

function mandar(url: string, corpo: Blob, mime: string, progresso: (n: number) => void, guardar: (x: XMLHttpRequest) => void) {
  return new Promise<void>((ok, falha) => {
    const x = new XMLHttpRequest();
    guardar(x);
    x.open("PUT", url);
    x.setRequestHeader("Content-Type", mime);
    x.upload.onprogress = (e) => e.lengthComputable && progresso(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? ok() : falha(new Error("O envio falhou. Tente de novo.")));
    x.onerror = () => falha(new Error("A conexão caiu durante o envio."));
    x.onabort = () => falha(new Error("cancelado"));
    x.send(corpo);
  });
}

export function useEnvios() {
  const router = useRouter();
  const [envios, setEnvios] = useState<Envio[]>([]);
  const [pergunta, setPergunta] = useState<{ nome: string; pasta: boolean; responder: (e: Escolha, todos: boolean) => void } | null>(null);
  const [todos, setTodos] = useState(false);
  const contador = useRef(0);
  const conexoes = useRef(new Map<number, XMLHttpRequest>());
  const cancelados = useRef(new Set<number>());
  const filaDePerguntas = useRef<Promise<unknown>>(Promise.resolve());

  const mudar = (id: number, m: Partial<Envio>) => setEnvios((l) => l.map((e) => (e.id === id ? { ...e, ...m } : e)));

  async function enviar(arquivos: ArquivoComCaminho[], paiId: string | null, substituir?: string) {
    if (arquivos.length === 0) return;
    const lote = arquivos.map((a) => ({ ...a, id: ++contador.current }));
    setEnvios((l) => [...l.filter((e) => e.estado === "fila" || e.estado === "enviando"), ...lote.map((a) => ({ id: a.id, nome: a.arquivo.name, progresso: 0, estado: "fila" as const }))]);

    // As pastas são criadas uma por vez, para não nascerem repetidas.
    const pastas = new Map<string, string | null>([["", paiId]]);
    const errosDePasta = new Map<string, string>();
    for (const a of lote) {
      const chave = a.pastas.join("/");
      if (pastas.has(chave) || errosDePasta.has(chave)) continue;
      try {
        pastas.set(chave, (await pedir({ etapa: "caminho", paiId, partes: a.pastas })).id);
      } catch (e) {
        errosDePasta.set(chave, (e as Error).message);
      }
    }

    let paraTodos: Escolha | null = null;
    const perguntar = (nome: string, pasta: boolean) => {
      const vez = filaDePerguntas.current.then(
        () =>
          paraTodos ??
          new Promise<Escolha>((ok) => {
            setTodos(false);
            setPergunta({ nome, pasta, responder: (e, t) => { if (t) paraTodos = e; setPergunta(null); ok(e); } });
          })
      );
      filaDePerguntas.current = vez;
      return vez;
    };

    const fila = [...lote];
    const trabalhar = async () => {
      for (let a = fila.shift(); a; a = fila.shift()) {
        const { id, arquivo } = a;
        if (cancelados.current.has(id)) continue;
        try {
          const chave = a.pastas.join("/");
          if (errosDePasta.has(chave)) throw new Error(errosDePasta.get(chave));
          mudar(id, { estado: "enviando" });
          const base = { etapa: "preparar", paiId: pastas.get(chave) ?? null, nome: arquivo.name, tamanho: arquivo.size, mime: tipoDe(arquivo) };
          let p = await pedir({ ...base, substituir });
          if (p.conflito) {
            const escolha = await perguntar(arquivo.name, p.conflito.pasta);
            if (escolha === "pular") {
              mudar(id, { estado: "cancelado" });
              continue;
            }
            // Um nome igual ao de uma pasta nunca substitui a pasta.
            p = await pedir(escolha === "substituir" && !p.conflito.pasta ? { ...base, substituir: p.conflito.id } : { ...base, manterOsDois: true });
          }
          if (cancelados.current.has(id)) continue;
          const mini = p.urlMini ? await miniatura(arquivo) : null;
          await mandar(p.url, arquivo, p.mime, (n) => mudar(id, { progresso: n }), (x) => conexoes.current.set(id, x));
          if (mini) await mandar(p.urlMini, mini, "image/webp", () => {}, () => {}).catch(() => {});
          await pedir({ etapa: "concluir", bilhete: p.bilhete });
          mudar(id, { estado: "pronto", progresso: 1 });
        } catch (e) {
          const m = (e as Error).message;
          mudar(id, m === "cancelado" ? { estado: "cancelado" } : { estado: "erro", erro: m });
        } finally {
          conexoes.current.delete(id);
        }
      }
    };
    await Promise.all([trabalhar(), trabalhar(), trabalhar()]);
    router.refresh();
  }

  function cancelar(id: number) {
    cancelados.current.add(id);
    const x = conexoes.current.get(id);
    if (x) x.abort();
    else mudar(id, { estado: "cancelado" });
  }

  const ativos = envios.filter((e) => e.estado === "fila" || e.estado === "enviando").length;
  // Fechar a aba no meio do envio perde o arquivo: o navegador avisa antes.
  useEffect(() => {
    if (ativos === 0) return;
    const segurar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", segurar);
    return () => window.removeEventListener("beforeunload", segurar);
  }, [ativos]);
  const prontos = envios.filter((e) => e.estado === "pronto").length;
  const erros = envios.filter((e) => e.estado === "erro").length;

  const elementos = (
    <>
      {envios.length > 0 && (
        <section aria-label="Envios" className="fixed bottom-5 right-5 z-40 w-[min(340px,calc(100vw-2.5rem))] rounded-2xl bg-surface border border-border-strong shadow-[0_18px_40px_-18px_rgba(20,22,31,0.45)] overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-ink text-paper text-sm font-bold">
            <span role="status">
              {ativos > 0 ? `Enviando ${ativos} ${ativos === 1 ? "arquivo" : "arquivos"}…` : `${prontos} ${prontos === 1 ? "envio concluído" : "envios concluídos"}${erros ? `, ${erros} com erro` : ""}`}
            </span>
            {ativos === 0 && <button type="button" aria-label="Fechar envios" onClick={() => setEnvios([])}><X className="w-4 h-4" /></button>}
          </div>
          <ul className="max-h-60 overflow-y-auto divide-y divide-border">
            {envios.map((e) => (
              <li key={e.id} className="px-4 py-2.5 text-sm">
                <div className="flex items-center gap-2.5">
                  <span className="truncate flex-1 font-semibold" title={e.nome}>{e.nome}</span>
                  {e.estado === "pronto" && <Check aria-label="Enviado" className="w-4 h-4 text-teal" />}
                  {e.estado === "erro" && <CircleAlert aria-label="Erro" className="w-4 h-4 text-terracotta" />}
                  {e.estado === "cancelado" && <span className="text-xs text-ink-soft">não enviado</span>}
                  {(e.estado === "fila" || e.estado === "enviando") && (
                    <button type="button" aria-label={`Cancelar envio de ${e.nome}`} onClick={() => cancelar(e.id)}><X className="w-4 h-4 text-ink-soft" /></button>
                  )}
                </div>
                {e.estado === "enviando" && (
                  <div className="h-1.5 rounded-full bg-border mt-1.5 overflow-hidden"><div className="h-full bg-yellow" style={{ width: `${Math.round(e.progresso * 100)}%` }} /></div>
                )}
                {e.erro && <p className="text-xs text-terracotta mt-0.5">{e.erro}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {pergunta && (
        <Janela titulo="Já existe um item com esse nome" fechar={() => pergunta.responder("pular", todos)}>
          <p className="text-sm text-ink-soft mb-4 break-words">
            “{pergunta.nome}” já está nesta pasta.{pergunta.pasta ? "" : " Ao substituir, a versão atual continua guardada em Detalhes."}
          </p>
          <label className="flex items-center gap-2 text-sm font-semibold mb-5">
            <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Fazer o mesmo com os outros repetidos
          </label>
          <div className="flex flex-wrap gap-2.5">
            {!pergunta.pasta && <button type="button" className={BOTAO} onClick={() => pergunta.responder("substituir", todos)}>Substituir</button>}
            <button type="button" className={pergunta.pasta ? BOTAO : BOTAO_CLARO} onClick={() => pergunta.responder("manter", todos)}>Manter os dois</button>
            <button type="button" className={BOTAO_CLARO} onClick={() => pergunta.responder("pular", todos)}>Não enviar</button>
          </div>
        </Janela>
      )}
    </>
  );
  return { enviar, elementos };
}

// Lê o que foi solto na tela, inclusive pastas inteiras.
export async function lerSoltos(dt: DataTransfer): Promise<ArquivoComCaminho[]> {
  const entradas = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter((e): e is FileSystemEntry => !!e);
  if (entradas.length === 0) return [...dt.files].map((arquivo) => ({ arquivo, pastas: [] }));
  const saida: ArquivoComCaminho[] = [];
  const ler = async (e: FileSystemEntry, pastas: string[]): Promise<void> => {
    if (e.isFile) {
      const arquivo = await new Promise<File>((ok, falha) => (e as FileSystemFileEntry).file(ok, falha));
      if (arquivo.name !== ".DS_Store") saida.push({ arquivo, pastas });
      return;
    }
    const leitor = (e as FileSystemDirectoryEntry).createReader();
    for (;;) {
      const parte = await new Promise<FileSystemEntry[]>((ok, falha) => leitor.readEntries(ok, falha));
      if (parte.length === 0) break;
      for (const f of parte) await ler(f, [...pastas, e.name]);
    }
  };
  for (const e of entradas) await ler(e, []);
  return saida;
}

export const lerPastaEscolhida = (lista: FileList): ArquivoComCaminho[] =>
  [...lista].filter((f) => f.name !== ".DS_Store").map((arquivo) => ({ arquivo, pastas: arquivo.webkitRelativePath.split("/").slice(0, -1) }));
