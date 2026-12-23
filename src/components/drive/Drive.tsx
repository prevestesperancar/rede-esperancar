"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight, Clock, Copy, Download, EllipsisVertical, FilePlus2, FolderInput, FolderPlus, FolderUp, HardDrive, History, Info, LayoutGrid, Link2, List, Pencil, Plus,
  RotateCcw, Search, Star, Trash2, Upload, UserPlus, Users, X, type LucideIcon,
} from "lucide-react";
import {
  apagarParaSempre, arquivosParaBaixar, copiarDrive, criarPastaDrive, favoritarDrive, mandarParaLixeira, moverDrive, renomearDrive, restaurarDrive, type Resposta,
} from "@/actions/drive";
import { LIMITE_REDE_DRIVE, tamanhoLegivel, type ItemVisto, type Vista } from "@/lib/drive";
import { montarZip, salvarNoComputador } from "@/lib/zip";
import type { DadosDrive } from "@/lib/queries/drive";
import { CONTROLE_PRIMARIO, CONTROLE_SELECT } from "@/components/gestao/controles";
import { BOTAO, BOTAO_CLARO, Janela } from "@/components/drive/Janela";
import { Desenho, JanelaCompartilhar, JanelaDetalhes, JanelaMover, JanelaNome, dataCurta, enderecoDoArquivo } from "@/components/drive/pecas";
import { lerPastaEscolhida, lerSoltos, useEnvios } from "@/components/drive/useEnvios";
import { Visualizador } from "@/components/drive/Visualizador";

const ABAS: { id: Vista; rotulo: string; Icone: LucideIcon; soCoordenacao?: boolean }[] = [
  { id: "meu", rotulo: "Meu Drive", Icone: HardDrive, soCoordenacao: true },
  { id: "compartilhados", rotulo: "Compartilhados", Icone: Users },
  { id: "recentes", rotulo: "Recentes", Icone: Clock },
  { id: "favoritos", rotulo: "Com estrela", Icone: Star },
  { id: "atividade", rotulo: "Atividade", Icone: History, soCoordenacao: true },
  { id: "lixeira", rotulo: "Lixeira", Icone: Trash2, soCoordenacao: true },
];
const VAZIO: Record<Vista, string> = {
  meu: "Esta pasta está vazia. Solte arquivos aqui ou use o botão Novo.",
  compartilhados: "Nada compartilhado por enquanto.",
  recentes: "Os arquivos enviados ou atualizados aparecem aqui.",
  favoritos: "Marque com estrela o que você usa mais.",
  lixeira: "A lixeira está vazia. Nada é apagado sozinho.",
  atividade: "Nenhuma atividade ainda.",
};
const TIPO_ARRASTO = "application/x-drive-itens";
type Ordem = "nome" | "data" | "tamanho";
type Aberta = { tipo: "nova" } | { tipo: "renomear" | "compartilhar" | "detalhes"; item: ItemVisto } | { tipo: "mover" | "apagar"; itens: ItemVisto[] } | null;

// Não é <button> porque o Firefox não deixa arrastar um item pelo botão dentro dele.
function Abridor({ abrir, rotulo, className, children }: { abrir?: () => void; rotulo?: string; className: string; children: ReactNode }) {
  if (!abrir) return <div className={className}>{children}</div>;
  return (
    <div
      role="button" tabIndex={0} aria-label={rotulo} onClick={abrir} className={`${className} cursor-pointer select-none`}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } }}
    >{children}</div>
  );
}

export function Drive({ dados, vista, pastaId, busca, coordenacao }: { dados: DadosDrive; vista: Vista; pastaId: string | null; busca: string; coordenacao: boolean }) {
  const router = useRouter();
  const { enviar, elementos: envios } = useEnvios();
  const [grade, setGrade] = useState(false);
  const [ordem, setOrdem] = useState<Ordem>("nome");
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [novo, setNovo] = useState(false);
  const [janela, setJanela] = useState<Aberta>(null);
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null);
  const [vendo, setVendo] = useState<ItemVisto | null>(dados.direto);
  const [alvo, setAlvo] = useState<string | null>(null);
  const [soltando, setSoltando] = useState(false);
  const arquivos = useRef<HTMLInputElement>(null);
  const pastaInteira = useRef<HTMLInputElement>(null);
  const novaVersao = useRef<HTMLInputElement>(null);
  const [versaoDe, setVersaoDe] = useState<ItemVisto | null>(null);

  useEffect(() => {
    // Lembra a escolha de visualização neste aparelho.
    const guardada = localStorage.getItem("drive-grade") === "1";
    const t = setTimeout(() => setGrade(guardada), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const campo = novaVersao.current;
    if (!versaoDe || !campo) return;
    const desistiu = () => setVersaoDe(null);
    campo.addEventListener("cancel", desistiu);
    campo.click();
    return () => campo.removeEventListener("cancel", desistiu);
  }, [versaoDe]);
  useEffect(() => {
    if (!aviso || aviso.erro) return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);
  useEffect(() => {
    if (!menu && !novo) return;
    const fechar = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e.type === "pointerdown" && (e.target as HTMLElement).closest("[data-menu]")) return;
      setMenu(null);
      setNovo(false);
    };
    document.addEventListener("pointerdown", fechar);
    document.addEventListener("keydown", fechar);
    window.addEventListener("resize", fechar);
    return () => {
      document.removeEventListener("pointerdown", fechar);
      document.removeEventListener("keydown", fechar);
      window.removeEventListener("resize", fechar);
    };
  }, [menu, novo]);

  const itens = useMemo(() => {
    if (vista === "recentes" || vista === "lixeira") return dados.itens;
    const l = [...dados.itens];
    if (ordem === "data") l.sort((a, b) => Number(b.pasta) - Number(a.pasta) || b.modificadoEm.localeCompare(a.modificadoEm));
    if (ordem === "tamanho") l.sort((a, b) => Number(b.pasta) - Number(a.pasta) || b.tamanho - a.tamanho);
    return l;
  }, [dados.itens, ordem, vista]);
  const escolhidos = itens.filter((i) => marcados.has(i.id));
  const visiveis = itens.filter((i) => !i.pasta);
  const posicao = vendo ? visiveis.findIndex((i) => i.id === vendo.id) : -1;
  const lixeira = vista === "lixeira" && !busca && !pastaId;

  function mostrar(r: Resposta<unknown>) {
    setAviso({ texto: r.mensagem, erro: !r.ok });
    if (r.ok) {
      setMarcados(new Set());
      router.refresh();
    }
    return r.ok;
  }
  const rodar = async (acao: Promise<Resposta<unknown>>) => mostrar(await acao.catch(() => ({ ok: false as const, mensagem: "Sem conexão. Tente de novo." })));

  function abrir(i: ItemVisto) {
    if (i.naLixeira) return;
    if (i.pasta) router.push(`/gestao/drive?pasta=${i.id}`);
    else setVendo(i);
  }

  async function baixar(lista: ItemVisto[]) {
    if (lista.length === 1 && !lista[0].pasta) {
      window.location.assign(enderecoDoArquivo(lista[0].id, "?baixar"));
      return;
    }
    setAviso({ texto: "Preparando os arquivos…", erro: false });
    try {
      const r = await arquivosParaBaixar(lista.map((i) => i.id));
      if (!r.ok) return void setAviso({ texto: r.mensagem, erro: true });
      const prontos: { caminho: string; dados: Uint8Array<ArrayBuffer> }[] = new Array(r.dados.length);
      let n = 0;
      const pegar = async () => {
        while (n < r.dados.length) {
          const vez = n++;
          const resposta = await fetch(enderecoDoArquivo(r.dados[vez].id, "?baixar"));
          if (!resposta.ok) throw new Error();
          prontos[vez] = { caminho: r.dados[vez].caminho, dados: new Uint8Array(await resposta.arrayBuffer()) };
        }
      };
      await Promise.all([pegar(), pegar(), pegar(), pegar()]);
      salvarNoComputador(montarZip(prontos), `${lista.length === 1 ? lista[0].nome : "Drive"}.zip`);
      setAviso({ texto: `${prontos.length} ${prontos.length === 1 ? "arquivo baixado" : "arquivos baixados"} em um zip.`, erro: false });
    } catch {
      setAviso({ texto: "Não foi possível baixar tudo. Tente de novo.", erro: true });
    }
  }

  async function copiarLink(i: ItemVisto) {
    try {
      await navigator.clipboard.writeText(`${location.origin}/gestao/drive?${i.pasta ? "pasta" : "arquivo"}=${i.id}`);
      setAviso({ texto: "Link copiado. Só abre para quem já tem acesso a este item.", erro: false });
    } catch {
      setAviso({ texto: "O navegador não deixou copiar o link.", erro: true });
    }
  }

  type Opcao = { rotulo: string; Icone: LucideIcon; fazer: () => void; perigo?: boolean };
  function opcoes(i: ItemVisto): Opcao[] {
    if (i.naLixeira) {
      return [
        { rotulo: "Restaurar", Icone: RotateCcw, fazer: () => rodar(restaurarDrive([i.id])) },
        { rotulo: "Apagar para sempre", Icone: Trash2, perigo: true, fazer: () => setJanela({ tipo: "apagar", itens: [i] }) },
      ];
    }
    const todas: (Opcao | false)[] = [
      { rotulo: "Baixar", Icone: Download, fazer: () => baixar([i]) },
      coordenacao && !i.sistema && { rotulo: "Compartilhar", Icone: UserPlus, fazer: () => setJanela({ tipo: "compartilhar", item: i }) },
      { rotulo: "Copiar link", Icone: Link2, fazer: () => copiarLink(i) },
      { rotulo: i.favorito ? "Tirar a estrela" : "Marcar com estrela", Icone: Star, fazer: () => rodar(favoritarDrive([i.id], !i.favorito)) },
      i.podeOrganizar && { rotulo: "Renomear", Icone: Pencil, fazer: () => setJanela({ tipo: "renomear", item: i }) },
      i.podeOrganizar && { rotulo: "Mover para…", Icone: FolderInput, fazer: () => setJanela({ tipo: "mover", itens: [i] }) },
      i.podeOrganizar && !i.pasta && { rotulo: "Fazer uma cópia", Icone: Copy, fazer: () => rodar(copiarDrive(i.id)) },
      i.nivel >= 2 && !i.pasta && !i.sistema && { rotulo: "Enviar nova versão", Icone: Upload, fazer: () => setVersaoDe(i) },
      { rotulo: "Detalhes e versões", Icone: Info, fazer: () => setJanela({ tipo: "detalhes", item: i }) },
      i.podeApagar && { rotulo: "Mandar para a lixeira", Icone: Trash2, perigo: true, fazer: () => rodar(mandarParaLixeira([i.id])) },
    ];
    return todas.filter((o): o is Opcao => !!o);
  }

  const abrirMenu = (id: string, x: number, y: number) => setMenu({ id, x: Math.max(8, Math.min(x, window.innerWidth - 240)), y: Math.max(8, Math.min(y, window.innerHeight - 410)) });
  const marcar = (id: string) => setMarcados((m) => { const n = new Set(m); if (!n.delete(id)) n.add(id); return n; });

  // Arrastar dentro do Drive move; soltar do computador envia.
  const pegarArrasto = (i: ItemVisto) => (e: DragEvent) => {
    const lista = marcados.has(i.id) ? escolhidos : [i];
    if (!lista.every((x) => x.podeOrganizar)) return e.preventDefault();
    e.dataTransfer.setData(TIPO_ARRASTO, JSON.stringify(lista.map((x) => x.id)));
    e.dataTransfer.effectAllowed = "move";
  };
  const destino = (id: string | null, ativo = true) => {
    const chave = id ?? "raiz";
    return ativo
      ? {
          onDragOver: (e: DragEvent) => { if (e.dataTransfer.types.includes(TIPO_ARRASTO)) { e.preventDefault(); e.stopPropagation(); setAlvo(chave); } },
          onDragLeave: () => setAlvo(null),
          onDrop: (e: DragEvent) => {
            const bruto = e.dataTransfer.getData(TIPO_ARRASTO);
            setAlvo(null);
            if (!bruto) return;
            e.preventDefault();
            e.stopPropagation();
            const ids = (JSON.parse(bruto) as string[]).filter((x) => x !== id);
            if (ids.length) rodar(moverDrive(ids, id));
          },
        }
      : {};
  };

  const itemDoMenu = menu && itens.find((i) => i.id === menu.id);
  const botaoBarra = "inline-flex items-center gap-1.5 text-sm font-bold px-3 py-1.5 rounded-full hover:bg-white/10";
  const linhaMenu = "w-full flex items-center gap-2.5 px-3.5 py-2 text-sm font-semibold text-left hover:bg-paper";

  const acoesDoItem = (i: ItemVisto): ReactNode => (
    <button
      type="button" data-menu aria-haspopup="menu" aria-label={`Opções de ${i.nome}`}
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (menu?.id === i.id) setMenu(null); else abrirMenu(i.id, r.right - 230, r.bottom + 4); }}
      className="w-9 h-9 rounded-full flex items-center justify-center text-ink-soft hover:bg-paper hover:text-ink flex-shrink-0"
    ><EllipsisVertical className="w-[18px] h-[18px]" /></button>
  );
  const caixa = (i: ItemVisto) => <input type="checkbox" aria-label={`Selecionar ${i.nome}`} checked={marcados.has(i.id)} onChange={() => marcar(i.id)} className="w-4 h-4 accent-[var(--yellow)] flex-shrink-0" />;
  const sinais = (i: ItemVisto) => (
    <>
      {i.favorito && <Star aria-label="Com estrela" className="w-3.5 h-3.5 text-yellow fill-yellow flex-shrink-0" />}
      {i.compartilhado && <Users aria-label="Compartilhado" className="w-3.5 h-3.5 text-ink-soft flex-shrink-0" />}
    </>
  );
  const comLugar = busca !== "" || vista !== "meu";

  return (
    <div
      onDragOver={(e) => { if (dados.podeEnviar && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setSoltando(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setSoltando(false); }}
      onDrop={(e) => { if (!e.dataTransfer.types.includes("Files")) return; e.preventDefault(); setSoltando(false); if (dados.podeEnviar) lerSoltos(e.dataTransfer).then((l) => enviar(l, pastaId)); }}
      className="relative min-h-[65vh]"
    >
      <div className="flex flex-wrap items-center gap-2.5 mb-4">
        {dados.podeEnviar && (
          <div data-menu className="relative">
            <button type="button" aria-haspopup="menu" aria-expanded={novo} onClick={() => setNovo(!novo)} className={`${CONTROLE_PRIMARIO} gap-1.5`}><Plus className="w-4 h-4" aria-hidden="true" />Novo</button>
            {novo && (
              <div role="menu" onClick={() => setNovo(false)} className="absolute z-20 top-12 left-0 w-56 py-1.5 rounded-2xl bg-surface border border-border-strong shadow-[0_18px_40px_-18px_rgba(20,22,31,0.45)]">
                <button role="menuitem" type="button" className={linhaMenu} onClick={() => setJanela({ tipo: "nova" })}><FolderPlus className="w-4 h-4" aria-hidden="true" />Nova pasta</button>
                <button role="menuitem" type="button" className={linhaMenu} onClick={() => arquivos.current?.click()}><FilePlus2 className="w-4 h-4" aria-hidden="true" />Enviar arquivos</button>
                <button role="menuitem" type="button" className={linhaMenu} onClick={() => pastaInteira.current?.click()}><FolderUp className="w-4 h-4" aria-hidden="true" />Enviar uma pasta</button>
              </div>
            )}
          </div>
        )}
        <form key={busca} action="/gestao/drive" role="search" className="relative flex-1 min-w-[200px]" onSubmit={(e) => { e.preventDefault(); const q = String(new FormData(e.currentTarget).get("q")).trim(); router.push(q ? `/gestao/drive?q=${encodeURIComponent(q)}` : "/gestao/drive"); }}>
          <Search aria-hidden="true" className="w-4 h-4 absolute left-4 top-3 text-ink-soft" />
          <input name="q" type="search" defaultValue={busca} aria-label="Procurar no Drive" placeholder="Procurar no Drive" className="w-full h-10 rounded-full border border-border-strong bg-surface pl-10 pr-4 text-sm outline-none focus:border-ink" />
        </form>
        {vista !== "atividade" && vista !== "recentes" && !lixeira && (
          <select aria-label="Ordenar por" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} className={CONTROLE_SELECT}>
            <option value="nome">Por nome</option><option value="data">Mais recentes</option><option value="tamanho">Maiores</option>
          </select>
        )}
        {vista !== "atividade" && (
          <button type="button" aria-label={grade ? "Ver em lista" : "Ver em grade"} onClick={() => { localStorage.setItem("drive-grade", grade ? "0" : "1"); setGrade(!grade); }} className="w-10 h-10 rounded-full border border-border-strong bg-surface flex items-center justify-center text-ink-soft hover:text-ink">
            {grade ? <List className="w-[18px] h-[18px]" /> : <LayoutGrid className="w-[18px] h-[18px]" />}
          </button>
        )}
      </div>

      <nav aria-label="Áreas do Drive" className="flex flex-wrap gap-1.5 mb-4">
        {ABAS.filter((a) => coordenacao || !a.soCoordenacao).map(({ id, rotulo, Icone }) => {
          const ativa = !busca && (pastaId ? id === (coordenacao ? "meu" : "compartilhados") : id === vista);
          return (
            <Link key={id} href={id === "meu" ? "/gestao/drive" : `/gestao/drive?ver=${id}`} aria-current={ativa ? "page" : undefined} className={`inline-flex items-center gap-2 text-sm font-bold px-3.5 py-2 rounded-full ${ativa ? "bg-ink text-paper" : "text-ink-soft hover:bg-surface hover:text-ink"}`}>
              <Icone className="w-4 h-4" aria-hidden="true" />{rotulo}
            </Link>
          );
        })}
      </nav>

      {(pastaId || busca) && (
        <div className="flex flex-wrap items-center gap-1 mb-3 text-sm font-bold">
          {busca ? (
            <span>{itens.length} {itens.length === 1 ? "resultado" : "resultados"} para “{busca}” <Link href="/gestao/drive" className="text-terracotta ml-2">Limpar</Link></span>
          ) : (
            <nav aria-label="Caminho" className="flex flex-wrap items-center gap-1">
              <Link href="/gestao/drive" {...destino(null, coordenacao)} className={`px-2 py-1 rounded-lg hover:bg-surface ${alvo === "raiz" ? "bg-yellow/30" : ""}`}>{coordenacao ? "Meu Drive" : "Compartilhados"}</Link>
              {dados.trilha.map((t, i) => (
                <span key={t.id} className="flex items-center gap-1">
                  <ChevronRight className="w-4 h-4 text-ink-soft" aria-hidden="true" />
                  {i === dados.trilha.length - 1 ? <span aria-current="page" className="px-2 py-1 break-words">{t.nome}</span> : <Link href={`/gestao/drive?pasta=${t.id}`} {...destino(t.id, dados.podeEnviar)} className={`px-2 py-1 rounded-lg hover:bg-surface ${alvo === t.id ? "bg-yellow/30" : ""}`}>{t.nome}</Link>}
                </span>
              ))}
            </nav>
          )}
        </div>
      )}

      <div role="status">
        {aviso && (
          <div className={`flex items-center justify-between gap-3 text-sm font-bold rounded-xl px-4 py-2.5 mb-3 ${aviso.erro ? "text-terracotta bg-terracotta/10" : "text-teal bg-teal/10"}`}>
            {aviso.texto}<button type="button" aria-label="Fechar aviso" onClick={() => setAviso(null)}><X className="w-4 h-4" /></button>
          </div>
        )}
      </div>

      {escolhidos.length > 0 && (
        <div className="sticky top-3 z-20 flex flex-wrap items-center gap-1 rounded-full bg-ink text-paper px-4 py-2 mb-3">
          <span className="text-sm font-bold mr-2">{escolhidos.length} {escolhidos.length === 1 ? "selecionado" : "selecionados"}</span>
          {lixeira ? (
            <>
              <button type="button" className={botaoBarra} onClick={() => rodar(restaurarDrive(escolhidos.map((i) => i.id)))}><RotateCcw className="w-4 h-4" aria-hidden="true" />Restaurar</button>
              <button type="button" className={botaoBarra} onClick={() => setJanela({ tipo: "apagar", itens: escolhidos })}><Trash2 className="w-4 h-4" aria-hidden="true" />Apagar para sempre</button>
            </>
          ) : (
            <>
              <button type="button" className={botaoBarra} onClick={() => baixar(escolhidos)}><Download className="w-4 h-4" aria-hidden="true" />Baixar</button>
              <button type="button" className={botaoBarra} onClick={() => rodar(favoritarDrive(escolhidos.map((i) => i.id), !escolhidos.every((i) => i.favorito)))}><Star className="w-4 h-4" aria-hidden="true" />Estrela</button>
              {escolhidos.every((i) => i.podeOrganizar) && (
                <>
                  <button type="button" className={botaoBarra} onClick={() => setJanela({ tipo: "mover", itens: escolhidos })}><FolderInput className="w-4 h-4" aria-hidden="true" />Mover</button>
                  <button type="button" className={botaoBarra} onClick={() => rodar(mandarParaLixeira(escolhidos.map((i) => i.id)))}><Trash2 className="w-4 h-4" aria-hidden="true" />Lixeira</button>
                </>
              )}
            </>
          )}
          <button type="button" className={`${botaoBarra} ml-auto`} onClick={() => setMarcados(new Set())}>Limpar</button>
        </div>
      )}

      {lixeira && itens.length > 0 && escolhidos.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-soft mb-3">
          Nada é apagado sozinho. Os itens ficam aqui até a coordenação decidir.
          <button type="button" className="font-bold text-terracotta" onClick={() => setJanela({ tipo: "apagar", itens })}>Esvaziar lixeira</button>
        </div>
      )}

      {vista === "atividade" && !busca && !pastaId ? (
        <ul className="rounded-[18px] bg-surface border border-border divide-y divide-border">
          {dados.atividades.length === 0 && <li className="p-8 text-center text-sm text-ink-soft">{VAZIO.atividade}</li>}
          {dados.atividades.map((a) => <li key={a.id} className="px-5 py-3 text-sm flex flex-wrap justify-between gap-x-4"><span className="break-words min-w-0">{a.texto}</span><span className="text-ink-soft">{dataCurta(a.quando)}</span></li>)}
        </ul>
      ) : itens.length === 0 ? (
        <div className="rounded-[18px] border-2 border-dashed border-border-strong py-16 px-6 text-center text-sm text-ink-soft">
          {dados.pastaSumiu ? "Esta pasta não existe mais ou não foi compartilhada com você." : busca ? "Nenhum item com esse nome." : pastaId && !dados.podeEnviar ? "Esta pasta está vazia." : VAZIO[pastaId ? "meu" : vista]}
        </div>
      ) : grade ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
          {itens.map((i) => (
            <li
              key={i.id} data-item={i.id} draggable={i.podeOrganizar && !i.naLixeira} onDragStart={pegarArrasto(i)} {...destino(i.id, i.pasta && i.nivel >= 2 && !i.sistema && !i.naLixeira)}
              onContextMenu={(e) => { e.preventDefault(); abrirMenu(i.id, e.clientX, e.clientY); }}
              className={`rounded-[18px] bg-surface border overflow-hidden ${alvo === i.id || marcados.has(i.id) ? "border-yellow ring-2 ring-yellow/50" : "border-border"}`}
            >
              <Abridor abrir={i.naLixeira ? undefined : () => abrir(i)} rotulo={`Abrir ${i.nome}`} className="w-full h-32 bg-paper flex items-center justify-center overflow-hidden"><Desenho item={i} grande /></Abridor>
              <div className="flex items-center gap-2 pl-3 pr-1.5 py-1.5">{caixa(i)}<span className="flex-1 min-w-0 truncate text-sm font-bold" title={i.nome}>{i.nome}</span>{sinais(i)}{acoesDoItem(i)}</div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="rounded-[18px] bg-surface border border-border divide-y divide-border">
          <li className="hidden md:flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-ink-soft">
            <input type="checkbox" aria-label="Selecionar tudo" checked={escolhidos.length === itens.length} onChange={() => setMarcados(escolhidos.length === itens.length ? new Set() : new Set(itens.map((i) => i.id)))} className="w-4 h-4 accent-[var(--yellow)]" />
            <span className="flex-1">Nome</span><span className="w-56">{lixeira ? "Apagado em" : "Última mudança"}</span><span className="w-20 text-right">Tamanho</span><span className="w-9" />
          </li>
          {itens.map((i) => (
            <li
              key={i.id} data-item={i.id} draggable={i.podeOrganizar && !i.naLixeira} onDragStart={pegarArrasto(i)} {...destino(i.id, i.pasta && i.nivel >= 2 && !i.sistema && !i.naLixeira)}
              onContextMenu={(e) => { e.preventDefault(); abrirMenu(i.id, e.clientX, e.clientY); }}
              className={`flex items-center gap-3 px-4 py-1.5 ${alvo === i.id ? "bg-yellow/30" : marcados.has(i.id) ? "bg-yellow/10" : "hover:bg-paper/60"}`}
            >
              {caixa(i)}
              <Abridor abrir={i.naLixeira ? undefined : () => abrir(i)} className="flex-1 min-w-0 flex items-center gap-3 text-left py-1.5">
                <span className="w-7 flex justify-center flex-shrink-0"><Desenho item={i} /></span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2"><span className="truncate text-sm font-bold" title={i.nome}>{i.nome}</span>{sinais(i)}</span>
                  {comLugar && !i.naLixeira && <span className="block truncate text-xs text-ink-soft">{i.caminho.length ? `em ${i.caminho.join(" / ")}` : coordenacao ? "em Meu Drive" : ""}</span>}
                </span>
              </Abridor>
              <span className="hidden md:block w-56 text-xs text-ink-soft truncate">{dataCurta(i.modificadoEm)}{i.autor && !lixeira ? `, ${i.autor}` : ""}</span>
              <span className="hidden md:block w-20 text-right text-xs text-ink-soft">{i.pasta ? "" : tamanhoLegivel(i.tamanho)}</span>
              {acoesDoItem(i)}
            </li>
          ))}
        </ul>
      )}

      {dados.uso && (
        <div className="mt-6 max-w-sm text-xs text-ink-soft">
          <div role="progressbar" aria-label="Espaço usado pela rede" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((dados.uso.rede / LIMITE_REDE_DRIVE) * 100)} className="h-2 rounded-full bg-border overflow-hidden mb-1.5">
            <div className={`h-full ${dados.uso.rede > LIMITE_REDE_DRIVE * 0.8 ? "bg-terracotta" : "bg-teal"}`} style={{ width: `${Math.min(100, (dados.uso.rede / LIMITE_REDE_DRIVE) * 100)}%` }} />
          </div>
          Este núcleo usa {tamanhoLegivel(dados.uso.nucleo)}. A rede toda usa {tamanhoLegivel(dados.uso.rede)} de {tamanhoLegivel(LIMITE_REDE_DRIVE)}, contando a lixeira.
          {dados.uso.rede > LIMITE_REDE_DRIVE * 0.8 && <strong className="block text-terracotta mt-1">O espaço está acabando.</strong>}
        </div>
      )}

      {soltando && <div className="pointer-events-none absolute inset-0 z-30 rounded-[18px] border-2 border-dashed border-yellow bg-yellow/15 flex items-center justify-center"><span className="rounded-full bg-ink text-paper font-bold px-5 py-3">Solte para enviar</span></div>}
      {menu && itemDoMenu && (
        <div role="menu" data-menu aria-label={`Opções de ${itemDoMenu.nome}`} style={{ left: menu.x, top: menu.y }} className="fixed z-40 w-[232px] py-1.5 rounded-2xl bg-surface border border-border-strong shadow-[0_18px_40px_-18px_rgba(20,22,31,0.45)]">
          {opcoes(itemDoMenu).map(({ rotulo, Icone, fazer, perigo }) => (
            <button key={rotulo} role="menuitem" type="button" onClick={() => { setMenu(null); fazer(); }} className={`${linhaMenu} ${perigo ? "text-terracotta" : ""}`}><Icone className="w-4 h-4" aria-hidden="true" />{rotulo}</button>
          ))}
        </div>
      )}

      <input ref={arquivos} type="file" multiple hidden onChange={(e) => { enviar([...(e.target.files ?? [])].map((arquivo) => ({ arquivo, pastas: [] })), pastaId); e.target.value = ""; }} />
      <input ref={(el) => { pastaInteira.current = el; el?.setAttribute("webkitdirectory", ""); }} type="file" multiple hidden onChange={(e) => { if (e.target.files) enviar(lerPastaEscolhida(e.target.files), pastaId); e.target.value = ""; }} />
      <input ref={novaVersao} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; const i = versaoDe; setVersaoDe(null); if (f && i) enviar([{ arquivo: f, pastas: [] }], i.paiId, i.id); e.target.value = ""; }} />

      {janela?.tipo === "nova" && <JanelaNome titulo="Nova pasta" inicial="" botao="Criar" salvar={(n) => criarPastaDrive(pastaId, n)} fechar={(r) => { setJanela(null); if (r) mostrar(r); }} />}
      {janela?.tipo === "renomear" && <JanelaNome titulo="Renomear" inicial={janela.item.nome} botao="Salvar" salvar={(n) => renomearDrive(janela.item.id, n)} fechar={(r) => { setJanela(null); if (r) mostrar(r); }} />}
      {janela?.tipo === "mover" && <JanelaMover itens={janela.itens} fechar={() => setJanela(null)} mover={(d) => { const ids = janela.itens.map((i) => i.id); setJanela(null); rodar(moverDrive(ids, d)); }} />}
      {janela?.tipo === "compartilhar" && <JanelaCompartilhar item={janela.item} rodar={rodar} fechar={() => setJanela(null)} />}
      {janela?.tipo === "detalhes" && <JanelaDetalhes item={janela.item} rodar={rodar} fechar={() => setJanela(null)} />}
      {janela?.tipo === "apagar" && (
        <Janela titulo="Apagar para sempre?" fechar={() => setJanela(null)}>
          <p className="text-sm text-ink-soft mb-5">{janela.itens.length === 1 ? `“${janela.itens[0].nome}”` : `${janela.itens.length} itens`} e tudo o que houver dentro, com as versões anteriores, serão apagados. Isso não pode ser desfeito.</p>
          <div className="flex gap-2.5">
            <button type="button" className={`${BOTAO} !bg-terracotta !text-white`} onClick={() => { const ids = janela.itens.map((i) => i.id); setJanela(null); rodar(apagarParaSempre(ids)); }}>Apagar para sempre</button>
            <button type="button" className={BOTAO_CLARO} onClick={() => setJanela(null)}>Cancelar</button>
          </div>
        </Janela>
      )}
      {vendo && (
        <Visualizador
          item={vendo} fechar={() => setVendo(null)}
          anterior={posicao > 0 ? () => setVendo(visiveis[posicao - 1]) : undefined}
          proximo={posicao >= 0 && posicao < visiveis.length - 1 ? () => setVendo(visiveis[posicao + 1]) : undefined}
        />
      )}
      {envios}
    </div>
  );
}
