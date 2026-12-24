import { limparTexto, semFormato } from "./texto-rico";

// Regras dos formulários que servem ao navegador e ao servidor.
export const TIPOS = {
  texto: "Resposta curta",
  textarea: "Parágrafo",
  radio: "Múltipla escolha",
  checkboxes: "Caixas de seleção",
  select: "Lista suspensa",
  checkbox: "Sim ou não",
  data: "Data",
  hora: "Horário",
  email: "E-mail",
  arquivo: "Envio de arquivo",
} as const;
export type TipoPergunta = keyof typeof TIPOS;

export type Campo = {
  id: string;
  label: string;
  tipo: TipoPergunta | "secao"; // "secao" começa uma nova página
  obrigatorio: boolean;
  ajuda?: string;
  opcoes?: string[];
  outro?: boolean; // aceita uma resposta escrita pela pessoa
  destinos?: Record<string, string>; // opção escolhida -> id da seção seguinte
  destinoPadrao?: string; // para onde vão as opções sem regra própria
  sigiloso?: boolean; // guardado cifrado no banco
  removido?: boolean; // saiu do formulário, mas já tem respostas
};

export type Arquivo = { chave: string; nome: string; mime: string; tamanho: number };
export type Valor = string | string[] | Arquivo;
export type Respostas = Record<string, Valor>;

export const INSCRICOES = { ESTUDANTES: "Inscrição de estudantes", VOLUNTARIOS: "Inscrição de voluntários" } as const;
export const tipoDeInscricao = (v: unknown) => (typeof v === "string" && Object.hasOwn(INSCRICOES, v) ? v : null);

export const INICIO = "inicio";
export const ENVIAR = "enviar";
export const TAMANHO_MAXIMO_ANEXO = 10 * 1000 * 1000;
export const TIPOS_DE_ANEXO = ["application/pdf", "image/jpeg", "image/png"];

export const temOpcoes = (c: Campo) => ["radio", "checkboxes", "select"].includes(c.tipo);
export const podeDesviar = (c: Campo) => c.tipo === "radio" || c.tipo === "select";
export const ehArquivo = (v: unknown): v is Arquivo => typeof v === "object" && v !== null && !Array.isArray(v) && "chave" in v;
export const textoDaResposta = (v: Valor | undefined) => (v === undefined ? "" : Array.isArray(v) ? v.join(", ") : ehArquivo(v) ? v.nome : v);
export const semRespostaVisivel = "Dado sigiloso. Veja na tela de respostas do formulário.";
export const vazio = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

export const lerCampos = (json: string) => JSON.parse(json) as Campo[];
// Para planilha, tabelas, filtros e avisos: a pergunta sem negrito, itálico ou link.
export const lerCamposSemFormato = (json: string) => lerCampos(json).map((c) => ({ ...c, label: semFormato(c.label) }));
export const camposAtivos = (campos: Campo[]) => campos.filter((c) => !c.removido);

export type Secao = { id: string; titulo: string; ajuda?: string; campos: Campo[] };

export function secoesDe(campos: Campo[]): Secao[] {
  const secoes: Secao[] = [{ id: INICIO, titulo: "", campos: [] }];
  for (const c of camposAtivos(campos)) {
    if (c.tipo === "secao") secoes.push({ id: c.id, titulo: c.label, ajuda: c.ajuda, campos: [] });
    else secoes.at(-1)!.campos.push(c);
  }
  return secoes[0].campos.length === 0 && secoes.length > 1 ? secoes.slice(1) : secoes;
}

// Índice da próxima página, ou null quando a próxima etapa é enviar. Só se anda para a frente.
export function proximaSecao(secoes: Secao[], atual: number, respostas: Record<string, unknown>): number | null {
  let destino: string | undefined;
  for (const c of secoes[atual].campos) {
    const v = respostas[c.id];
    if (!podeDesviar(c) || typeof v !== "string" || !v) continue;
    destino = (Object.hasOwn(c.destinos ?? {}, v) ? c.destinos![v] : c.destinoPadrao) ?? destino;
  }
  if (destino === ENVIAR) return null;
  const alvo = secoes.findIndex((s) => s.id === destino);
  const proxima = alvo > atual ? alvo : atual + 1;
  return proxima < secoes.length ? proxima : null;
}

// Perguntas das páginas por onde a pessoa passou: as outras não são cobradas nem guardadas.
export function camposDoCaminho(campos: Campo[], respostas: Record<string, unknown>): Campo[] {
  const secoes = secoesDe(campos);
  const visto: Campo[] = [];
  for (let i: number | null = 0; i !== null; i = proximaSecao(secoes, i, respostas)) visto.push(...secoes[i].campos);
  return visto;
}

export function erroDaResposta(c: Campo, v: unknown): string | null {
  if (vazio(v) || (typeof v === "string" && !v.trim())) return c.obrigatorio ? "Esta pergunta é obrigatória." : null;
  if (c.tipo === "arquivo") return typeof v === "object" ? null : "Envie o arquivo de novo.";
  if (c.tipo === "checkboxes") {
    if (!Array.isArray(v) || v.length > 100 || v.some((x) => typeof x !== "string" || !x.trim() || x.length > 2000)) return "Resposta inválida.";
    const extras = v.filter((x) => !c.opcoes?.includes(x));
    return extras.length > (c.outro ? 1 : 0) ? "Escolha uma das opções." : null;
  }
  if (typeof v !== "string") return "Resposta inválida.";
  if (v.length > (c.tipo === "textarea" ? 10_000 : 2000)) return "A resposta está muito longa.";
  if (temOpcoes(c) && !c.opcoes?.includes(v) && !(c.outro && c.tipo === "radio")) return "Escolha uma das opções.";
  if (c.tipo === "checkbox" && v !== "Sim" && v !== "Não") return "Escolha uma das opções.";
  if (c.tipo === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())) return "Digite um e-mail válido.";
  if (c.tipo === "data" && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))) return "Digite uma data válida.";
  if (c.tipo === "hora" && !/^\d{2}:\d{2}$/.test(v)) return "Digite um horário válido.";
  return null;
}

// Trechos que os modelos deixam para a coordenação completar antes de abrir.
const LACUNA = /\[preencher[^\]]*\]/gi;
export function lacunas(f: { titulo: string; descricao?: string | null; mensagemFinal?: string | null; campos: Campo[] }): string[] {
  const textos = [f.titulo, f.descricao, f.mensagemFinal, ...camposAtivos(f.campos).flatMap((c) => [c.label, c.ajuda, ...(c.opcoes ?? [])])];
  return textos.flatMap((t) => (t ? semFormato(t) : "").match(LACUNA) ?? []);
}

export const temLacuna = (c: Campo) => lacunas({ titulo: "", campos: [c] }).length > 0;

// Diz onde está o primeiro trecho por completar.
export function avisoDeLacuna(f: { titulo: string; descricao?: string | null; mensagemFinal?: string | null; campos: Campo[] }): string | null {
  const todas = lacunas(f);
  if (!todas.length) return null;
  const c = camposAtivos(f.campos).find(temLacuna);
  const onde = lacunas({ titulo: f.titulo, campos: [] }).length ? "no título"
    : lacunas({ titulo: "", descricao: f.descricao, campos: [] }).length ? "na descrição do formulário"
    : c ? `${c.tipo === "secao" ? "na seção" : "na pergunta"} “${semFormato(c.label).replace(LACUNA, "…").slice(0, 90)}”` : "na mensagem depois do envio";
  return `complete o trecho ${todas[0]}, que está ${onde}.${todas.length > 1 ? ` Depois dele, ainda há mais ${todas.length - 1}.` : ""}`;
}

// Limpa o que veio do editor; devolve uma frase quando algo precisa ser corrigido.
export function conferirCampos(bruto: unknown): Campo[] | string {
  if (!Array.isArray(bruto) || bruto.length > 300) return "Não foi possível ler as perguntas.";
  const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const campos: Campo[] = [];
  for (const b of bruto as Partial<Campo>[]) {
    const id = texto(b?.id, 60);
    const tipo = b?.tipo;
    if (!id || id === INICIO || id === ENVIAR || campos.some((c) => c.id === id) || !tipo || (tipo !== "secao" && !Object.hasOwn(TIPOS, tipo))) return "Não foi possível ler as perguntas.";
    const label = tipo === "secao" ? semFormato(texto(b.label, 3000)).trim() : limparTexto(b.label, 3000);
    if (!label) return tipo === "secao" ? "Dê um título para cada seção." : "Há uma pergunta sem texto. Escreva a pergunta ou exclua.";
    const c: Campo = { id, label, tipo, obrigatorio: tipo !== "secao" && b.obrigatorio === true };
    const ajuda = limparTexto(b.ajuda, 3000);
    if (ajuda) c.ajuda = ajuda;
    if (temOpcoes(c)) {
      c.opcoes = [...new Set((Array.isArray(b.opcoes) ? b.opcoes : []).map((o) => texto(o, 2000)).filter(Boolean))].slice(0, 500);
      if (c.opcoes.length === 0) return `Adicione pelo menos uma opção em “${semFormato(label).slice(0, 80)}”.`;
      if (b.outro && tipo !== "select") c.outro = true;
    }
    if (podeDesviar(c)) {
      const regras = Object.entries(b.destinos ?? {}).map(([o, d]) => [o.trim(), d] as const).filter(([o, d]) => c.opcoes!.includes(o) && typeof d === "string" && d);
      if (regras.length) c.destinos = Object.fromEntries(regras);
      if (typeof b.destinoPadrao === "string" && b.destinoPadrao) c.destinoPadrao = b.destinoPadrao;
    }
    if (b.sigiloso && ["texto", "textarea", "email", "data"].includes(tipo)) c.sigiloso = true;
    campos.push(c);
  }
  if (!campos.some((c) => c.tipo !== "secao")) return "Adicione pelo menos uma pergunta.";
  for (const [i, c] of campos.entries()) {
    for (const d of [...Object.values(c.destinos ?? {}), c.destinoPadrao]) {
      if (d && d !== ENVIAR && !campos.slice(i + 1).some((x) => x.tipo === "secao" && x.id === d)) {
        return `Em “${semFormato(c.label).slice(0, 80)}”, uma regra leva a uma seção que não existe mais ou que vem antes. Escolha outra.`;
      }
    }
  }
  return campos;
}
