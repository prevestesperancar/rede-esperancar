import { describe, it, expect } from "vitest";
import { normalizarNome } from "../normalizar-nome";

describe("normalizarNome", () => {
  it("ignora maiúsculas, acentos e espaços sobrando", () => {
    expect(normalizarNome("  Ana  Clara   Machado da Silva ")).toBe(normalizarNome("ANA CLARA MACHADO DA SILVA"));
    expect(normalizarNome("Júlio César")).toBe(normalizarNome("JULIO CESAR"));
  });

  it("não confunde nomes diferentes", () => {
    expect(normalizarNome("Ana Clara")).not.toBe(normalizarNome("Ana Clara Silva"));
  });
});
