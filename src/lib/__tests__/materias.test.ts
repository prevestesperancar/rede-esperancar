import { describe, it, expect } from "vitest";
import { secoesDaMateria, materiasIndividuaisDaMateria } from "../materia-secao";
import { grupoDaMateria } from "../grupo-materia";

describe("matéria do professor → seções da prova", () => {
  it("Linguagens e Português caem no Texto Base e Linguagens", () => {
    expect(secoesDaMateria("Linguagens")).toEqual(expect.arrayContaining(["Texto Base", "Linguagens"]));
    expect(secoesDaMateria("Português")).toEqual(expect.arrayContaining(["Texto Base", "Linguagens"]));
  });

  it("matéria composta junta as seções de todas", () => {
    expect(materiasIndividuaisDaMateria("Sociologia, Filosofia").sort()).toEqual(["Filosofia", "Sociologia"]);
  });

  it("matéria desconhecida não devolve nada", () => {
    expect(materiasIndividuaisDaMateria("Dança")).toEqual([]);
    expect(secoesDaMateria(null)).toEqual([]);
  });
});

describe("grupo geral (área)", () => {
  it("agrupa as matérias nas áreas tradicionais", () => {
    expect(grupoDaMateria("Geografia")).toBe("Humanas");
    expect(grupoDaMateria("Física")).toBe("Exatas");
    expect(grupoDaMateria("Biologia")).toBe("Biológicas");
    expect(grupoDaMateria("Espanhol")).toBe("Linguagens");
    expect(grupoDaMateria("Qualquer")).toBe("Outras");
  });
});
