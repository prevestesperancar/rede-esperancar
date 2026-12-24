import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { pdfDosCertificados } from "../certificado-pdf";
import { conferirEmissao, cpfFormatado, cpfValido, dataPorExtenso, nomesDosArquivos, preencherExtras, textoDaPessoa, textoPadrao, trocarCampos } from "../certificados";

const pessoa = { nome: "Ana Lúcia", detalhe: "", horas: "", pessoaId: null, extras: {} };
const base = { categoria: "ALUNO", texto: "Certificamos que {nome} participou.", localData: "Rio, 1 de março de 2027", pessoas: [pessoa] };

describe("certificados", () => {
  it("monta o texto e tira o trecho sem matéria", () => {
    const t = textoPadrao("PROFESSOR", "Pré X", "2026-03-01", "2026-12-05", true);
    expect(textoDaPessoa(t, { ...pessoa, detalhe: "Biologia", horas: "40" })).toBe("Certificamos que {nome} atuou como professor(a) de Biologia voluntário(a) no Pré X, no período de 01/03/2026 a 05/12/2026, com carga horária total de 40 horas.");
    expect(textoDaPessoa(t, { ...pessoa, horas: "40" })).toContain("como professor(a) voluntário(a) no Pré X");
    const v = textoPadrao("VOLUNTARIO", "Pré X", "", "", false);
    expect(textoDaPessoa(v, { ...pessoa, detalhe: "monitor(a)" })).toBe("Certificamos que {nome} atuou como monitor(a) voluntário(a) no Pré X.");
    expect(textoDaPessoa(v, pessoa)).toContain("como voluntário(a) no");
    expect(nomesDosArquivos(["Camilly Victória", "A/B", "camilly victória"])).toEqual(["Certificado Camilly Victória.pdf", "Certificado A B.pdf", "Certificado camilly victória (2).pdf"]);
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
  it("põe CPF, RG e outros dados depois do nome", () => {
    const t = trocarCampos(base.texto, [], ["CPF"]);
    expect(t).toBe("Certificamos que {nome}, CPF {cpf}, participou.");
    const t2 = trocarCampos(t, ["CPF"], ["CPF", "Data de nascimento"]);
    expect(t2).toBe("Certificamos que {nome}, CPF {cpf}, Data de nascimento {data de nascimento}, participou.");
    expect(trocarCampos(t2, ["CPF", "Data de nascimento"], [])).toBe(base.texto);
    expect(trocarCampos("Eu, {nome}, estive.", [], ["RG"])).toBe("Eu, {nome}, RG {rg}, estive.");
    const com = (extras: Record<string, string>) => conferirEmissao({ ...base, texto: t, campos: ["CPF"], pessoas: [{ ...pessoa, extras }] });
    expect(com({})).toEqual({ erro: "Falta preencher CPF de Ana Lúcia." });
    expect((com({ cpf: "11111111111" }) as { erro: string }).erro).toContain("não existe");
    const ok = com({ cpf: "52998224725", outro: "x" });
    expect("dados" in ok && ok.dados.pessoas[0].extras).toEqual({ cpf: "529.982.247-25" });
    expect(preencherExtras(t, { cpf: "529.982.247-25" })).toBe("Certificamos que {nome}, CPF 529.982.247-25, participou.");
    expect((conferirEmissao({ ...base, campos: ["RG"] }) as { erro: string }).erro).toContain("{rg}");
    expect((conferirEmissao({ ...base, campos: ["Nome"] }) as { erro: string }).erro).toContain("já existe");
    expect([cpfValido("529.982.247-25"), cpfValido("529.982.247-24"), cpfFormatado("5299")]).toEqual([true, false, "529.9"]);
  });
  it("faz uma página por pessoa, mesmo com nome comprido ou letra rara", async () => {
    const folha = { nome: "Łucja " + "Conceição ".repeat(9), texto: "Certificamos que {nome}, ok 😀. " + "palavra ".repeat(70), localData: "Rio", assinatura: null };
    const pdf = await PDFDocument.load(await pdfDosCertificados([folha, { ...folha, nome: "Bia" }], { nome: "Pré", logoUrl: null }));
    expect(pdf.getPageCount()).toBe(2);
  });
});
