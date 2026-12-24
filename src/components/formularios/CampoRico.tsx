"use client";

import { useEffect, useRef, useState } from "react";
import { Bold, Italic, Link2, RemoveFormatting, Underline } from "lucide-react";
import { escreverTrechos, lerTrechos, linkSeguro, type Trecho } from "@/lib/texto-rico";

function montar(el: HTMLElement, texto: string) {
  el.replaceChildren(
    ...lerTrechos(texto).map((x) => {
      let no: Node = document.createTextNode(x.t);
      const envolver = (tag: string) => { const e = document.createElement(tag); e.append(no); no = e; return e; };
      if (x.u) envolver("u");
      if (x.i) envolver("i");
      if (x.b) envolver("b");
      if (x.href) envolver("a").setAttribute("href", x.href);
      return no;
    })
  );
}

function ler(el: HTMLElement): string {
  const saida: Trecho[] = [];
  const andar = (no: Node, e: Omit<Trecho, "t">) => {
    if (no.nodeType === Node.TEXT_NODE) return void saida.push({ ...e, t: (no.textContent ?? "").replace(/\u00a0/g, " ") });
    if (!(no instanceof HTMLElement)) return;
    const bloco = no.tagName === "DIV" || no.tagName === "P";
    if (no.tagName === "BR") {
      const sozinho = no.parentElement !== el && /^(DIV|P)$/.test(no.parentElement?.tagName ?? "") && !no.nextSibling;
      if (!sozinho) saida.push({ t: "\n" });
      return;
    }
    if (bloco && no.previousSibling) saida.push({ t: "\n" });
    const peso = no.style.fontWeight;
    const f = { ...e };
    if (/^(B|STRONG)$/.test(no.tagName)) f.b = true;
    if (peso) f.b = peso === "bold" || Number(peso) >= 600 || undefined;
    if (/^(I|EM)$/.test(no.tagName) || no.style.fontStyle === "italic") f.i = true;
    if (no.tagName === "U" || no.style.textDecoration.includes("underline")) f.u = true;
    if (no.tagName === "A") f.href = linkSeguro(no.getAttribute("href") ?? "") ?? undefined;
    no.childNodes.forEach((x) => andar(x, f));
  };
  el.childNodes.forEach((x) => andar(x, {}));
  return escreverTrechos(saida);
}

// Campo de texto em que a formatação aparece enquanto se escreve.
export function CampoRico({ valor, mudar, rotulo, dica, focar = false, className = "" }: { valor: string; mudar: (v: string) => void; rotulo: string; dica: string; focar?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inicio = useRef({ valor, focar });
  useEffect(() => {
    const el = ref.current!;
    montar(el, inicio.current.valor);
    if (!inicio.current.focar) return;
    el.focus();
    getSelection()?.selectAllChildren(el);
    getSelection()?.collapseToEnd();
  }, []);

  return (
    <div
      ref={ref} data-rico="" data-dica={dica} role="textbox" aria-multiline="true" aria-label={rotulo} contentEditable suppressContentEditableWarning
      onInput={(e) => {
        const texto = ler(e.currentTarget);
        if (!texto.trim() && !e.currentTarget.textContent) e.currentTarget.replaceChildren(); // sobra um <br> e a dica não volta
        mudar(texto);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        document.execCommand("insertLineBreak");
      }}
      onPaste={(e) => {
        // Cola só o texto: cores e fontes de outros programas ficam de fora.
        e.preventDefault();
        const caixa = document.createElement("div");
        caixa.textContent = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
        document.execCommand("insertHTML", false, caixa.innerHTML.replace(/\n/g, "<br>"));
      }}
      onDrop={(e) => e.preventDefault()}
      className={`whitespace-pre-wrap break-words cursor-text empty:before:content-[attr(data-dica)] empty:before:text-ink-faint [&_a]:text-terracotta [&_a]:underline [&_b]:font-extrabold ${className}`}
    />
  );
}

const campoAtual = () => (document.activeElement instanceof HTMLElement && document.activeElement.dataset.rico !== undefined ? document.activeElement : null);
const linkAtual = () => { const n = getSelection()?.anchorNode; return (n instanceof Element ? n : n?.parentElement)?.closest("a") ?? null; };

// Uma barra só, para o campo em que a pessoa está escrevendo.
export function BarraFormato({ avisar }: { avisar: (texto: string) => void }) {
  const [ativo, setAtivo] = useState<{ bold: boolean; italic: boolean; underline: boolean; link: boolean } | null>(null);
  useEffect(() => {
    const ver = () => setAtivo(campoAtual() ? { bold: document.queryCommandState("bold"), italic: document.queryCommandState("italic"), underline: document.queryCommandState("underline"), link: !!linkAtual() } : null);
    const eventos = ["selectionchange", "focusin", "focusout", "input"] as const;
    const depois = () => setTimeout(ver, 0);
    eventos.forEach((e) => document.addEventListener(e, depois));
    return () => eventos.forEach((e) => document.removeEventListener(e, depois));
  }, []);

  const aplicar = (comando: string, valor?: string) => {
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(comando, false, valor);
  };
  const link = () => {
    const campo = campoAtual();
    const selecao = getSelection();
    if (!campo || !selecao?.rangeCount) return;
    const atual = linkAtual();
    if (atual) selecao.selectAllChildren(atual);
    if (selecao.isCollapsed) return avisar("Selecione primeiro o texto que vai virar link.");
    const trecho = selecao.getRangeAt(0).cloneRange();
    const digitado = prompt("Endereço do link (deixe em branco para tirar o link):", atual?.getAttribute("href") ?? "https://");
    if (digitado === null) return;
    campo.focus();
    selecao.removeAllRanges();
    selecao.addRange(trecho);
    const endereco = digitado.trim() === "https://" ? "" : digitado.trim();
    if (!endereco) return aplicar("unlink");
    const seguro = linkSeguro(endereco);
    if (!seguro) return avisar("Este endereço não parece um link. Confira e tente de novo.");
    aplicar("createLink", seguro);
  };

  const botoes = [
    { nome: "Negrito", Icone: Bold, ligado: ativo?.bold, clicar: () => aplicar("bold") },
    { nome: "Itálico", Icone: Italic, ligado: ativo?.italic, clicar: () => aplicar("italic") },
    { nome: "Sublinhado", Icone: Underline, ligado: ativo?.underline, clicar: () => aplicar("underline") },
    { nome: "Link", Icone: Link2, ligado: ativo?.link, clicar: link },
    { nome: "Limpar formatação", Icone: RemoveFormatting, ligado: undefined, clicar: () => { aplicar("removeFormat"); aplicar("unlink"); } },
  ];
  return (
    <div role="toolbar" aria-label="Formatação do texto" className="flex gap-0.5">
      {botoes.map(({ nome, Icone, ligado, clicar }) => (
        <button
          key={nome} type="button" aria-label={nome} aria-pressed={ligado} title={ativo ? nome : `${nome}: clique antes no texto que quer formatar`} disabled={!ativo}
          onMouseDown={(e) => e.preventDefault()} onClick={clicar}
          className={`p-2 rounded-full disabled:opacity-35 ${ligado ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper hover:text-ink"}`}
        ><Icone className="w-[17px] h-[17px]" aria-hidden="true" /></button>
      ))}
    </div>
  );
}
