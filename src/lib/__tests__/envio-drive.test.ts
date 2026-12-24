import { describe, expect, it } from "vitest";
import { acharEstudante, linhasDaResposta, nomeDoAnexo } from "../envio-drive";
import type { Campo } from "../formularios";

const lista = [
  { id: "1", nome: "Ana Souza", email: "casa@x.com", nascimento: "2008-01-02" },
  { id: "2", nome: "João Silva", email: "joao@x.com", nascimento: "" },
  { id: "3", nome: "Joao  Silva", email: "outro@x.com", nascimento: "" },
];
const p = (nome: string, email = "", nascimento = "") => ({ nome, email, nascimento });

describe("pasta certa para cada envio", () => {
  it("usa o e-mail, mas não mistura irmãos", () => {
    expect(acharEstudante(lista, p("Ana S.", "CASA@x.com"))?.id).toBe("1");
    expect(acharEstudante(lista, p("Bruno Souza", "casa@x.com"))).toBeNull();
  });
  it("usa o nome completo só quando é de uma pessoa", () => {
    expect(acharEstudante(lista, p("ANA SOUZA"))?.id).toBe("1");
    expect(acharEstudante(lista, p("João Silva"))).toBeNull();
    expect(acharEstudante(lista, p("Ana"))).toBeNull();
    expect(acharEstudante(lista, p("Ana Souza", "", "2001-01-01"))).toBeNull();
  });
  it("dá nome aos anexos pela pergunta", () => {
    expect(nomeDoAnexo("Anexe seu RG *", "image/jpeg")).toBe("Anexe seu RG.jpg");
    expect(nomeDoAnexo("RG/CPF:", "application/pdf")).not.toMatch(/[/:]/);
  });
  it("nunca escreve dado sigiloso no PDF", () => {
    const campos: Campo[] = [
      { id: "s", label: "Dados", tipo: "secao", obrigatorio: false },
      { id: "c", label: "CPF", tipo: "texto", obrigatorio: true, sigiloso: true },
      { id: "d", label: "Nascimento", tipo: "data", obrigatorio: true },
      { id: "v", label: "Vazia", tipo: "texto", obrigatorio: false },
    ];
    const l = linhasDaResposta(campos, { c: "111.222.333-44", d: "2008-01-02" });
    expect(JSON.stringify(l)).not.toContain("111");
    expect(l).toHaveLength(3);
    expect(l[2]).toEqual({ pergunta: "Nascimento", resposta: "02/01/2008" });
  });
});
