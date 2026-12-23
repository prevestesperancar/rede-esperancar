import { describe, expect, it } from "vitest";
import { diasDoTexto, erroNosHorarios, lerHorarios, textoDosHorarios } from "../horario-turma";

const h = (dia: string, inicio = "18:00", fim = "21:00") => ({ dia, inicio, fim });

describe("horário da turma", () => {
  it("monta o texto", () => {
    expect(textoDosHorarios([h("sab", "09:00", "13:00")])).toBe("Sábado, 09:00 às 13:00");
    expect(textoDosHorarios([h("qui"), h("ter")])).toBe("Terça e quinta, 18:00 às 21:00");
    expect(textoDosHorarios(["seg", "ter", "qua", "qui", "sex"].map((d) => h(d)))).toBe("Segunda a sexta, 18:00 às 21:00");
    expect(textoDosHorarios(["seg", "ter", "qua", "qui", "sex", "sab", "dom"].map((d) => h(d)))).toBe("Todos os dias, 18:00 às 21:00");
    expect(textoDosHorarios([h("sab", "09:00", "13:00"), h("ter"), h("qui"), h("seg")])).toBe("Segunda, terça e quinta, 18:00 às 21:00; sábado, 09:00 às 13:00");
  });
  it("recusa cadastro errado", () => {
    expect(erroNosHorarios([])).toMatch(/pelo menos um dia/);
    expect(erroNosHorarios([h("seg"), h("seg")])).toMatch(/repetido/);
    expect(erroNosHorarios([h("xyz")])).toMatch(/inválido/);
    expect(erroNosHorarios([h("ter", "", "")])).toMatch(/Preencha.*terça/);
    expect(erroNosHorarios([h("ter", "25:00", "26:00")])).toMatch(/Preencha/);
    expect(erroNosHorarios([h("ter", "21:00", "18:00")])).toMatch(/depois do início/);
    expect(erroNosHorarios([h("ter"), h("sab", "09:00", "13:00")])).toBeNull();
  });
  it("lê só dados no formato certo", () => {
    expect(lerHorarios(JSON.stringify([h("qui"), h("ter")])).map((x) => x.dia)).toEqual(["ter", "qui"]);
    expect(lerHorarios("não é json")).toEqual([]);
    expect(lerHorarios(null)).toEqual([]);
    expect(lerHorarios([null, { dia: "seg" }, 3])).toEqual([]);
  });
  it("reconhece os dias das turmas antigas", () => {
    expect(diasDoTexto("Sábado").map((x) => x.dia)).toEqual(["sab"]);
    expect(diasDoTexto("Noturno Ter/Qui").map((x) => x.dia)).toEqual(["ter", "qui"]);
    expect(diasDoTexto("Noturno")).toEqual([]);
  });
});
