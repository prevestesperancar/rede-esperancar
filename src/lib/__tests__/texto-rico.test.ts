import { describe, expect, it } from "vitest";
import { avisoDeLacuna, conferirCampos } from "../formularios";
import { escreverTrechos, lerTrechos, limparTexto, linkSeguro, semFormato } from "../texto-rico";

describe("texto com formatação", () => {
  it("vai e volta sem mudar", () => {
    const t = 'Leve <b>RG e <i>CPF</i></b>.\nVeja o <a href="https://x.org/a?b=1"><u>edital</u></a> <u>hoje</u>';
    expect(semFormato(t)).toBe("Leve RG e CPF.\nVeja o edital hoje");
    expect(semFormato(limparTexto(t, 500))).toBe(semFormato(t));
    expect(limparTexto(limparTexto(t, 500), 500)).toBe(limparTexto(t, 500));
    expect(lerTrechos("a < b e 3 > 2 <script>x</script>")).toEqual([{ t: "a < b e 3 > 2 <script>x</script>" }]);
  });
  it("fecha marcas soltas, corta pelo texto e descarta o vazio", () => {
    expect(limparTexto("<b>abc", 10)).toBe("<b>abc</b>");
    expect(limparTexto("<b>abcdef</b>", 3)).toBe("<b>abc</b>");
    expect(limparTexto("<b> </b>", 10)).toBe("");
    expect(escreverTrechos([{ t: "a", b: true }, { t: "b", b: true }])).toBe("<b>ab</b>");
  });
  it("só aceita link seguro", () => {
    expect(linkSeguro("instagram.com/pre")).toBe("https://instagram.com/pre");
    expect(linkSeguro("ana@x.org")).toBe("mailto:ana@x.org");
    for (const ruim of ["javascript:alert(1)", "data:text/html,x", "JaVaScRiPt://x.org/%0aalert(1)", 'https://x.org/"onclick', "oi"]) expect(linkSeguro(ruim)).toBeNull();
    expect(limparTexto('<a href="javascript:alert(1)">x</a>', 50)).toBe("x");
  });
  it("na pergunta guarda a formatação; no título da seção, não", () => {
    const c = conferirCampos([{ id: "s", tipo: "secao", label: "<b>Dados</b>", obrigatorio: false }, { id: "a", tipo: "texto", label: "Seu <b>nome</b>", obrigatorio: true }]);
    expect(typeof c === "string" ? c : c.map((x) => x.label)).toEqual(["Dados", "Seu <b>nome</b>"]);
    expect(conferirCampos([{ id: "a", tipo: "texto", label: "<b></b>", obrigatorio: true }])).toContain("sem texto");
  });
  it("diz onde está o trecho por completar", () => {
    const campos = [{ id: "a", tipo: "texto" as const, label: "Posso ir <b>[preencher: dias]</b>", obrigatorio: true }];
    expect(avisoDeLacuna({ titulo: "T", campos })).toBe("complete o trecho [preencher: dias], que está na pergunta “Posso ir …”.");
    expect(avisoDeLacuna({ titulo: "T", descricao: "[preencher: x]", campos })).toContain("na descrição do formulário. Depois dele, ainda há mais 1.");
    expect(avisoDeLacuna({ titulo: "T", campos: [] })).toBeNull();
  });
});
