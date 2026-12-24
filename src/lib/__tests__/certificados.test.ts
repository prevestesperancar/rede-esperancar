import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { pdfDosCertificados } from "../certificado-pdf";
import { conferirEmissao, dataPorExtenso, textoDaPessoa, textoPadrao } from "../certificados";

const pessoa = { nome: "Ana Lúcia", detalhe: "", horas: "", pessoaId: null };
const base = { categoria: "ALUNO", texto: "Certificamos que {nome} participou.", localData: "Rio, 1 de março de 2027", pessoas: [pessoa] };

describe("certificados", () => {
  it("monta o texto e tira o trecho sem matéria", () => {
    const t = textoPadrao("PROFESSOR", "Pré X", "2026-03-01", "2026-12-05", true);
    expect(textoDaPessoa(t, { ...pessoa, detalhe: "Biologia", horas: "40" })).toBe("Certificamos que {nome} atuou como professor(a) voluntário(a) de Biologia no Pré X, no período de 01/03/2026 a 05/12/2026, com carga horária total de 40 horas.");
    expect(textoDaPessoa(t, { ...pessoa, horas: "40" })).toContain("voluntário(a) no Pré X");
    expect(dataPorExtenso("2026-12-05")).toBe("5 de dezembro de 2026");
  });
  it("recusa o que sairia errado", () => {
    expect(conferirEmissao(base)).toHaveProperty("dados");
    for (const [m, trecho] of [
      [{ texto: "Sem o campo" }, "{nome}"], [{ texto: "{nome} {nota}" }, "{nota}"], [{ texto: "{nome} {horas}" }, "carga horária de Ana"],
      [{ pessoas: [] }, "pelo menos uma"], [{ categoria: "toString" }, "Escolha"], [{ localData: "" }, "cidade"],
    ] as const) expect((conferirEmissao({ ...base, ...m }) as { erro: string }).erro).toContain(trecho);
    expect(conferirEmissao(null)).toHaveProperty("erro");
  });
  it("faz uma página por pessoa, mesmo com nome comprido ou letra rara", async () => {
    const folha = { nome: "Łucja " + "Conceição ".repeat(9), texto: "Certificamos que {nome}, ok 😀. " + "palavra ".repeat(70), localData: "Rio", assinatura: null };
    const pdf = await PDFDocument.load(await pdfDosCertificados([folha, { ...folha, nome: "Bia" }], { nome: "Pré", logoUrl: null }));
    expect(pdf.getPageCount()).toBe(2);
  });
});
