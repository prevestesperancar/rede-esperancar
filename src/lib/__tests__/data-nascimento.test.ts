import { describe, it, expect } from "vitest";
import { parseDataBr } from "../csv";

// Regra: a mesma data sempre vira meia-noite UTC, em qualquer fuso.
// Um Date em horário local (ex: Brasil, UTC-3) vira 03:00Z e quebra a
// comparação com os cartões-resposta (ver consulta.ts).
describe("parseDataBr", () => {
  it("devolve meia-noite UTC pra data brasileira", () => {
    const d = parseDataBr("03/10/2008");
    expect(d?.toISOString()).toBe("2008-10-03T00:00:00.000Z");
  });

  it("aceita formato ISO também", () => {
    expect(parseDataBr("2008-10-03")?.toISOString()).toBe("2008-10-03T00:00:00.000Z");
  });

  it("valor vazio ou inválido vira null", () => {
    expect(parseDataBr("")).toBeNull();
    expect(parseDataBr("não é data")).toBeNull();
  });
});
