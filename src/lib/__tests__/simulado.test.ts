import { describe, it, expect } from "vitest";
import {
  corrigirAutomaticamente,
  montarGabaritoEfetivo,
  conceitoUerj,
  pontosConceito,
  rotuloConceito,
  corrigirComLingua,
} from "../simulado";

const gabarito60 = Array.from({ length: 60 }, (_, i) => (i < 22 ? "A" : i < 27 ? "?" : "B")).join(",");

describe("corrigirAutomaticamente", () => {
  it("conta acertos e considera ANULADA como acerto pra todos", () => {
    expect(corrigirAutomaticamente("A,B,ANULADA,C", "A,X,D,C")).toBe(3);
  });

  it("não conta resposta em branco como acerto", () => {
    expect(corrigirAutomaticamente("A,B", "?,?")).toBe(0);
  });
});

describe("língua estrangeira (questões 23 a 27)", () => {
  const simulado = {
    gabarito: gabarito60,
    gabaritoIngles: "C,D,B,B,B",
    gabaritoEspanhol: "B,A,C,D,B",
    gabaritoFrances: "B,C,D,A,A",
  };

  it("usa o gabarito do idioma escolhido pelo aluno", () => {
    const efetivo = montarGabaritoEfetivo(simulado, "Inglês").split(",");
    expect(efetivo.slice(22, 27)).toEqual(["C", "D", "B", "B", "B"]);
    const frances = montarGabaritoEfetivo(simulado, "Francês").split(",");
    expect(frances.slice(22, 27)).toEqual(["B", "C", "D", "A", "A"]);
  });

  it("sem idioma escolhido, as questões de língua não contam", () => {
    const efetivo = montarGabaritoEfetivo(simulado, null).split(",");
    expect(efetivo.slice(22, 27).every((c) => c === "?")).toBe(true);
  });
});

describe("conceito UERJ", () => {
  it("usa as faixas oficiais (de 60 questões)", () => {
    expect(conceitoUerj(43, 60)).toBe("A");
    expect(conceitoUerj(37, 60)).toBe("B");
    expect(conceitoUerj(31, 60)).toBe("C");
    expect(conceitoUerj(25, 60)).toBe("D");
    expect(conceitoUerj(24, 60)).toBe("E");
  });

  it("pontos por conceito", () => {
    expect(pontosConceito("A")).toBe(20);
    expect(pontosConceito("B")).toBe(15);
    expect(pontosConceito("C")).toBe(10);
    expect(pontosConceito("D")).toBe(5);
    expect(pontosConceito("E")).toBeNull();
  });

  it("conceito E não mostra texto de eliminação", () => {
    expect(rotuloConceito("E")).toBe("");
    expect(rotuloConceito("A")).toBe("20 pontos");
  });

  it("nota corrigida com língua não depende de quem não escolheu idioma", () => {
    const simulado = { gabarito: gabarito60, gabaritoIngles: "C,D,B,B,B", gabaritoEspanhol: null, gabaritoFrances: null };
    const respostas = Array.from({ length: 60 }, () => "A").join(",");
    expect(corrigirComLingua(simulado, respostas, null)).toBe(corrigirAutomaticamente(montarGabaritoEfetivo(simulado, null), respostas));
  });
});
