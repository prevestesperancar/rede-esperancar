import { beforeAll, describe, expect, it } from "vitest";
import { camposDoCaminho, conferirCampos, erroDaResposta, lacunas, type Campo } from "../formularios";
import { MODELOS, montarModelo, type ModeloId } from "../formularios-modelos";
import { cifrar, decifrar } from "../sigilo";

const modelo = (id: ModeloId) => montarModelo(id, "Núcleo X", ["Núcleo X", "Núcleo Y"]);
const ids = (campos: Campo[], r: Record<string, unknown>) => camposDoCaminho(campos, r).map((c) => c.id);

describe("formulários", () => {
  beforeAll(() => { process.env.AUTH_SECRET ??= "segredo-de-teste"; });

  it("os modelos passam pela mesma conferência do editor, sem perder nada", () => {
    for (const id of Object.keys(MODELOS) as ModeloId[]) {
      expect(conferirCampos(modelo(id).campos), id).toEqual(modelo(id).campos);
      expect(lacunas(modelo(id)).length, id).toBeGreaterThan(0);
    }
  });
  it("estudante sem bolsa não passa por documentos nem conta", () => {
    const { campos } = modelo("estudantes");
    const sem = ids(campos, { municipio: "Niterói", bolsa: "Não" });
    expect(sem).not.toContain("bairro");
    expect(sem).not.toContain("conta");
    expect(sem.at(-1)).toBe("lgpd");
    const com = ids(campos, { municipio: "Rio de Janeiro", bolsa: "Sim" });
    expect(com).toEqual(expect.arrayContaining(["bairro", "anexo-rg", "conta", "lgpd"]));
  });
  it("comunicação não precisa escolher disciplina", () => {
    const { campos } = modelo("voluntarios");
    expect(ids(campos, { area: "Comunicação" })).not.toContain("disciplina");
    expect(ids(campos, { area: "Professor(a) voluntário(a)" })).toContain("disciplina");
  });
  it("não aceita regra que volta para trás e nunca entra em círculo", () => {
    const s = (id: string): Campo => ({ id, label: id, tipo: "secao", obrigatorio: false });
    const q: Campo = { id: "q", label: "Q", tipo: "radio", obrigatorio: true, opcoes: ["A"], destinos: { A: "um" } };
    const campos = [s("um"), q, s("dois"), { ...q, id: "r", destinos: undefined }];
    expect(conferirCampos(campos)).toContain("vem antes");
    expect(ids(campos, { q: "A" })).toEqual(["q", "r"]);
  });
  it("confere as respostas", () => {
    const c = (extra: Partial<Campo>): Campo => ({ id: "x", label: "X", tipo: "texto", obrigatorio: true, ...extra });
    expect(erroDaResposta(c({}), "  ")).toBeTruthy();
    expect(erroDaResposta(c({ obrigatorio: false }), undefined)).toBeNull();
    expect(erroDaResposta(c({ tipo: "email" }), "a@b")).toBeTruthy();
    expect(erroDaResposta(c({ tipo: "radio", opcoes: ["A"] }), "B")).toBeTruthy();
    expect(erroDaResposta(c({ tipo: "radio", opcoes: ["A"], outro: true }), "B")).toBeNull();
    expect(erroDaResposta(c({ tipo: "checkboxes", opcoes: ["A"], outro: true }), ["A", "B", "C"])).toBeTruthy();
    expect(erroDaResposta(c({ tipo: "arquivo" }), "texto")).toBeTruthy();
    expect(erroDaResposta(c({}), { chave: "x" })).toBeTruthy();
  });
  it("guarda o dado sigiloso embaralhado", () => {
    const g = cifrar("123.456.789-00");
    expect(JSON.stringify(g)).not.toContain("456");
    expect(decifrar(g)).toBe("123.456.789-00");
    expect(decifrar("comum")).toBe("comum");
  });
});
