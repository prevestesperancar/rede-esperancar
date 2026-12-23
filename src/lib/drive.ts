// Regras do Drive interno que servem ao navegador e ao servidor.
export const NIVEL = { NENHUM: 0, LEITOR: 1, EDITOR: 2, COORDENACAO: 3 } as const;
export const TAMANHO_MAXIMO_DRIVE = 500 * 1000 * 1000;
// A nuvem tem 10 GB grátis para a rede toda; 1 GB fica reservado aos arquivos do site.
export const LIMITE_REDE_DRIVE = 9 * 1000 * 1000 * 1000;
export const LIMITE_ZIP = 300 * 1000 * 1000;

export const VISTAS = ["meu", "compartilhados", "recentes", "favoritos", "lixeira", "atividade"] as const;
export type Vista = (typeof VISTAS)[number];

export type ItemVisto = {
  id: string;
  paiId: string | null;
  pasta: boolean;
  nome: string;
  descricao: string | null;
  mime: string | null;
  tamanho: number;
  miniatura: boolean;
  favorito: boolean;
  compartilhado: boolean;
  nivel: number;
  // Renomear, mover e mandar para a lixeira exigem edição na pasta de fora.
  podeOrganizar: boolean;
  podeApagar: boolean;
  sistema: boolean;
  modificadoEm: string;
  autor: string | null;
  caminho: string[];
  naLixeira: boolean;
};

export class ErroDrive extends Error {}

export function nomeValido(bruto: string): string {
  const nome = bruto.normalize("NFC").replace(/\s+/g, " ").trim();
  if (!nome) throw new ErroDrive("Escreva um nome.");
  if (nome.length > 180) throw new ErroDrive("O nome está muito longo (máximo de 180 letras).");
  if (/[/\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(nome) || nome === "." || nome === "..") {
    throw new ErroDrive("O nome não pode ter barras nem caracteres especiais invisíveis.");
  }
  return nome;
}

function separarExtensao(nome: string): [string, string] {
  const i = nome.lastIndexOf(".");
  return i > 0 && nome.length - i <= 10 ? [nome.slice(0, i), nome.slice(i)] : [nome, ""];
}

export const mesmoNome = (a: string, b: string) => a.toLocaleLowerCase("pt-BR") === b.toLocaleLowerCase("pt-BR");

// "foto.jpg" -> "foto (1).jpg" quando já existe um igual na pasta.
export function nomeLivre(nome: string, usados: string[]): string {
  const [base, ext] = separarExtensao(nome);
  let tentativa = nome;
  for (let n = 1; usados.some((u) => mesmoNome(u, tentativa)); n++) tentativa = `${base} (${n})${ext}`;
  return tentativa;
}

export function tamanhoLegivel(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  const unidades = ["KB", "MB", "GB"];
  let v = bytes / 1000;
  let i = 0;
  while (v >= 1000 && i < unidades.length - 1) {
    v /= 1000;
    i++;
  }
  return `${v.toLocaleString("pt-BR", { maximumFractionDigits: v < 10 ? 1 : 0 })} ${unidades[i]}`;
}

export type TipoArquivo = "imagem" | "video" | "audio" | "pdf" | "texto" | "planilha" | "documento" | "apresentacao" | "compactado" | "outro";

export function tipoDoArquivo(nome: string, mime: string | null): TipoArquivo {
  const ext = separarExtensao(nome.toLowerCase())[1].slice(1);
  const m = mime ?? "";
  if (/^image\/(png|jpe?g|gif|webp|avif|bmp|svg\+xml)$/.test(m)) return "imagem";
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("audio/")) return "audio";
  if (m === "application/pdf") return "pdf";
  if (["xls", "xlsx", "csv", "ods"].includes(ext)) return "planilha";
  if (["doc", "docx", "odt", "rtf"].includes(ext)) return "documento";
  if (["ppt", "pptx", "odp", "key"].includes(ext)) return "apresentacao";
  if (["zip", "rar", "7z", "gz"].includes(ext)) return "compactado";
  if (m.startsWith("text/") || ["txt", "md"].includes(ext)) return "texto";
  return "outro";
}

// Só estes tipos abrem dentro do navegador; o resto sempre é baixado.
export function abreNoNavegador(mime: string | null): boolean {
  const m = mime ?? "";
  return /^image\/(png|jpe?g|gif|webp|avif|bmp)$/.test(m) || /^(video|audio)\/[\w.+-]+$/.test(m) || m === "application/pdf" || m === "text/plain";
}

export const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

// Mover uma pasta para dentro dela mesma criaria um laço sem fim.
export function criaLaco(id: string, destinoId: string | null, paiDe: (id: string) => string | null | undefined): boolean {
  for (let atual: string | null | undefined = destinoId, n = 0; atual && n < 500; atual = paiDe(atual), n++) if (atual === id) return true;
  return false;
}
