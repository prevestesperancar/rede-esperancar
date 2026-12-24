import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage } from "pdf-lib";
import sharp from "sharp";

export type FolhaCertificado = {
  nome: string;
  texto: string;
  localData: string;
  assinatura: { id: string; nome: string; cargo: string; png: Buffer } | null;
};

const cor = (hex: string) => rgb(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255);
const AMARELO = cor("#f19700"), TINTA = cor("#14161f"), PAPEL = cor("#f6f7f2"), TERRACOTA = cor("#e1512e"), VERDE = cor("#0c6b5d"), CINZA = cor("#565a66");
const L = 841.89, A = 595.28, MARGEM = 104, LARGURA = L - MARGEM - 64;

const RAIZ = process.cwd();
export const fontes = () =>
  Promise.all([
    readFile(path.join(RAIZ, "src/app/fontes/certificado-regular.ttf")),
    readFile(path.join(RAIZ, "src/app/fontes/certificado-negrito.ttf")),
    readFile(path.join(RAIZ, "src/app/fontes/certificado-titulo.ttf")),
    readFile(path.join(RAIZ, "public/images/logo-rede.png")),
  ]);

// A logo do núcleo vem do endereço salvo pela coordenação; sem ela, o certificado sai do mesmo jeito.
async function logoDoNucleo(url: string | null): Promise<Buffer | null> {
  if (!url?.startsWith("https://")) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    return await sharp(Buffer.from(await r.arrayBuffer())).trim().resize({ width: 640, height: 320, fit: "inside", withoutEnlargement: true }).png().toBuffer();
  } catch {
    return null;
  }
}

type Palavra = { t: string; f: PDFFont };

// Letras que a fonte não tem viram a mais próxima, sem acento, ou somem.
export function escreviveis(texto: string, f: PDFFont) {
  const tem = new Set(f.getCharacterSet());
  const cabe = (s: string) => [...s].filter((c) => tem.has(c.codePointAt(0)!)).join("");
  return [...texto.normalize("NFC")].map((c) => (tem.has(c.codePointAt(0)!) || c === "\n" ? c : cabe(c.normalize("NFD")))).join("");
}

function linhas(texto: string, nome: string, regular: PDFFont, negrito: PDFFont, tamanho: number, largura: number): Palavra[][] {
  const saida: Palavra[][] = [];
  for (const paragrafo of texto.split("\n")) {
    // Cada bloco é uma palavra; a pontuação colada ao nome não pode cair sozinha na outra linha.
    const blocos: Palavra[][] = [[]];
    paragrafo.split("{nome}").forEach((parte, i) => {
      const junta = (t: string, f: PDFFont) =>
        escreviveis(t, f).split(" ").forEach((p, j) => {
          if (j) blocos.push([]);
          if (p) blocos.at(-1)!.push({ t: p, f });
        });
      if (i) junta(nome, negrito);
      junta(parte, regular);
    });
    let linha: Palavra[] = [], usado = 0;
    const espaco = regular.widthOfTextAtSize(" ", tamanho);
    for (const b of blocos.filter((x) => x.length)) {
      const w = b.reduce((n, p) => n + p.f.widthOfTextAtSize(p.t, tamanho), 0);
      if (linha.length && usado + espaco + w > largura) { saida.push(linha); linha = []; usado = 0; }
      if (linha.length) { linha.push({ t: " ", f: regular }); usado += espaco; }
      linha.push(...b);
      usado += w;
    }
    saida.push(linha);
  }
  return saida;
}

export async function pdfDosCertificados(folhas: FolhaCertificado[], nucleo: { nome: string; logoUrl: string | null }): Promise<Uint8Array<ArrayBuffer>> {
  const [[r, n, t, rede], logo] = await Promise.all([fontes(), logoDoNucleo(nucleo.logoUrl)]);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(folhas.length === 1 ? `Certificado ${folhas[0].nome}` : "Certificados", { showInWindowTitleBar: true });
  pdf.setAuthor(nucleo.nome);
  const [regular, negrito, titulo] = await Promise.all([r, n, t].map((f) => pdf.embedFont(f, { subset: true })));
  const logoRede = await pdf.embedPng(rede);
  const logoNucleo = logo && (await pdf.embedPng(logo));
  const assinaturas = new Map<string, PDFImage>();

  for (const c of folhas) {
    const pg = pdf.addPage([L, A]);
    const imagem = (img: PDFImage, x: number, y: number, w: number, h: number) => {
      const s = img.scaleToFit(w, h);
      pg.drawImage(img, { x, y: y + (h - s.height) / 2, ...s });
      return s.width;
    };
    const centro = (texto: string, f: PDFFont, size: number, x: number, y: number, max: number, color = TINTA) => {
      const s = escreviveis(texto, f);
      const cabe = Math.min(size, (size * max) / Math.max(1, f.widthOfTextAtSize(s, size)));
      pg.drawText(s, { x: x - f.widthOfTextAtSize(s, cabe) / 2, y, size: cabe, font: f, color });
    };
    pg.drawRectangle({ x: 0, y: 0, width: L, height: A, color: PAPEL });
    pg.drawRectangle({ x: 0, y: 0, width: 46, height: A, color: AMARELO });
    pg.drawRectangle({ x: 0, y: 0, width: 46, height: 150, color: TERRACOTA });
    pg.drawRectangle({ x: 0, y: 150, width: 46, height: 92, color: VERDE });

    const usado = imagem(logoRede, MARGEM, A - 122, 130, 66);
    if (logoNucleo) imagem(logoNucleo, MARGEM + usado + 28, A - 122, 150, 66);

    pg.drawText("Certificado", { x: MARGEM - 3, y: A - 200, size: 54, font: titulo, color: TINTA });

    // O texto diminui até caber entre o título e a assinatura.
    let tamanho = 19, corpo = linhas(c.texto, c.nome, regular, negrito, tamanho, LARGURA);
    while (tamanho > 9 && corpo.length * tamanho * 1.55 > 165) corpo = linhas(c.texto, c.nome, regular, negrito, --tamanho, LARGURA);
    corpo.forEach((linha, i) => {
      let x = MARGEM;
      for (const p of linha) {
        pg.drawText(p.t, { x, y: A - 246 - i * tamanho * 1.55, size: tamanho, font: p.f, color: TINTA });
        x += p.f.widthOfTextAtSize(p.t, tamanho);
      }
    });

    pg.drawText(escreviveis(c.localData, regular), { x: MARGEM, y: 84, size: 13, font: regular, color: CINZA, maxWidth: 330, lineHeight: 18 });

    const meio = L - 64 - 135;
    if (c.assinatura) {
      let img = assinaturas.get(c.assinatura.id);
      if (!img) assinaturas.set(c.assinatura.id, (img = await pdf.embedPng(c.assinatura.png)));
      const s = img.scaleToFit(210, 74);
      pg.drawImage(img, { x: meio - s.width / 2, y: 106, ...s });
    }
    pg.drawLine({ start: { x: meio - 135, y: 104 }, end: { x: meio + 135, y: 104 }, thickness: 1, color: TINTA });
    if (c.assinatura) centro(c.assinatura.nome, negrito, 13, meio, 86, 270);
    centro(c.assinatura?.cargo || "Coordenação", regular, 11, meio, 70, 270, CINZA);
    centro(nucleo.nome, regular, 11, meio, 55, 270, CINZA);
  }
  return (await pdf.save()) as Uint8Array<ArrayBuffer>;
}
