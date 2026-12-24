import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import { escreviveis, fontes } from "@/lib/certificado-pdf";
import type { Linha } from "@/lib/envio-drive";

const L = 595.28, A = 841.89, M = 56;
const TINTA = rgb(0.078, 0.086, 0.122), CINZA = rgb(0.337, 0.353, 0.4), AMARELO = rgb(0.945, 0.592, 0);

function quebrar(texto: string, f: PDFFont, tam: number): string[] {
  const saida: string[] = [];
  for (const paragrafo of escreviveis(texto.replace(/\r/g, "").replace(/\t/g, " "), f).split("\n")) {
    let linha = "";
    for (let palavra of paragrafo.split(" ")) {
      if (linha && f.widthOfTextAtSize(`${linha} ${palavra}`, tam) > L - 2 * M) { saida.push(linha); linha = ""; }
      // Endereço comprido ou texto sem espaços: corta para não sair da folha.
      while (f.widthOfTextAtSize(palavra, tam) > L - 2 * M) {
        let n = palavra.length - 1;
        while (n > 1 && f.widthOfTextAtSize(palavra.slice(0, n), tam) > L - 2 * M) n = Math.floor(n * 0.9);
        saida.push(palavra.slice(0, n));
        palavra = palavra.slice(n);
      }
      linha = linha ? `${linha} ${palavra}` : palavra;
    }
    saida.push(linha);
  }
  return saida;
}

export async function pdfDaResposta(p: { formulario: string; nome: string; quando: Date; linhas: Linha[] }) {
  const [r, n] = await fontes();
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`${p.nome} - ${p.formulario}`, { showInWindowTitleBar: true });
  const [regular, negrito] = await Promise.all([r, n].map((f) => pdf.embedFont(f, { subset: true })));
  let pg = pdf.addPage([L, A]);
  let y = A - M;
  const escrever = (texto: string, f: PDFFont, tam: number, color = TINTA, junto = 0) => {
    const linhas = quebrar(texto, f, tam);
    if (junto && y - tam * 1.4 * Math.min(linhas.length, 3) - junto < M) { pg = pdf.addPage([L, A]); y = A - M; }
    for (const l of linhas) {
      if (y - tam * 1.4 < M) { pg = pdf.addPage([L, A]); y = A - M; }
      y -= tam * 1.4;
      pg.drawText(l, { x: M, y, size: tam, font: f, color });
    }
  };
  pg.drawRectangle({ x: M, y: y - 6, width: 48, height: 6, color: AMARELO });
  y -= 14;
  escrever(p.nome, negrito, 19);
  escrever(p.formulario, regular, 11, CINZA);
  escrever(`Enviado em ${p.quando.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}`, regular, 11, CINZA);
  y -= 8;
  for (const l of p.linhas) {
    if ("secao" in l) { y -= 12; escrever(l.secao, negrito, 13.5, TINTA, 40); continue; }
    y -= 8;
    escrever(l.pergunta, regular, 9.5, CINZA, 18);
    escrever(l.resposta, negrito, 11);
  }
  return Buffer.from(await pdf.save());
}
