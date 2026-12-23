import { describe, expect, it } from "vitest";
import { conflitosDe, emHora, emMinutos, type AulaDaGrade, type MonitoriaDaGrade } from "../conflitos-grade";
import { DIAS_MONITORIA, diaPadrao } from "../dias";
import { erroNaFaixa } from "../horario-turma";
import { menuDaGestao } from "../menus";
import { nomeCurto, rotaDoMonitor } from "../monitor";

const aula = (o: Partial<AulaDaGrade> = {}): AulaDaGrade => ({
  id: "a", turmaId: "t1", turma: "T1", disciplina: "Matemática", professorId: "p",
  diaSemana: "Sábado 1", horaInicio: "09:00", horaFim: "10:00", ...o,
});

const monitoria = (o: Partial<MonitoriaDaGrade> = {}): MonitoriaDaGrade => ({
  id: "m", turmaId: null, disciplina: null, professorId: "p", diaSemana: "Sábado", horaInicio: "09:00", horaFim: "09:30", ...o,
});
const conflitosDaAula = (a: AulaDaGrade, aulas: AulaDaGrade[], ms: MonitoriaDaGrade[]) => conflitosDe(a, "Ana", aulas, ms);

describe("conflitos da grade", () => {
  it("acusa choque na turma e do professor em outra turma", () => {
    expect(conflitosDaAula(aula(), [aula({ id: "b", professorId: "x", horaInicio: "09:30", horaFim: "10:30" })], [])).toHaveLength(1);
    expect(conflitosDaAula(aula(), [aula({ id: "b", turmaId: "t2" })], [])[0]).toContain("Ana já dá");
    expect(conflitosDaAula(aula(), [aula({ id: "b", turmaId: "t2", professorId: "x" })], [])).toEqual([]);
  });
  it("aceita aulas seguidas, a própria aula e sábados alternados", () => {
    const outras = [aula(), aula({ id: "b", horaInicio: "10:00", horaFim: "11:00" }), aula({ id: "c", diaSemana: "Sábado 2" })];
    expect(conflitosDaAula(aula(), outras, [])).toEqual([]);
  });
  it("considera a monitoria do professor, e sábado sem número vale para os dois", () => {
    const m = monitoria();
    expect(conflitosDaAula(aula(), [], [m])).toHaveLength(1);
    expect(conflitosDaAula(aula({ diaSemana: "Domingo" }), [], [m])).toEqual([]);
  });
  it("trata Quarta e Quarta-feira como o mesmo dia", () => {
    expect(conflitosDaAula(aula({ diaSemana: "Quarta-feira" }), [], [monitoria({ diaSemana: "Quarta" })])).toHaveLength(1);
  });
  it("confere a monitoria com a turma e com a pessoa, sem inventar choque quando não há responsável", () => {
    const outra = monitoria({ id: "o", turmaId: "t1", professorId: null });
    expect(conflitosDe(outra, null, [aula()], [])[0]).toContain("A turma já tem Matemática");
    expect(conflitosDe(monitoria(), "Ana", [aula()], [])[0]).toContain("Ana já dá");
    expect(conflitosDe(monitoria({ id: "o", professorId: null }), null, [], [monitoria({ professorId: null })])).toEqual([]);
  });
  it("converte horário", () => expect(emHora(emMinutos("09:50") + 75)).toBe("11:05"));
});

describe("monitor", () => {
  it("só abre as páginas do próprio menu", () => {
    const hrefs = menuDaGestao("MONITOR").flatMap((g) => g.itens.map((i) => i.href));
    expect(hrefs).toEqual(["/gestao", "/gestao/monitorias", "/gestao/solicitacoes", "/gestao/materiais"]);
    expect(hrefs.every(rotaDoMonitor)).toBe(true);
    for (const r of ["/gestao/estudantes", "/gestao/inscricoes", "/gestao/turmas", "/gestao/usuarios", "/gestao/materiais/x"]) expect(rotaDoMonitor(r)).toBe(false);
  });
  it("encurta o nome do estudante", () => {
    expect(nomeCurto(" Maria Clara da Silva ")).toBe("Maria S.");
    expect(nomeCurto("Maria")).toBe("Maria");
  });
});

describe("padrão de dias e horários", () => {
  it("escreve o dia por extenso e não mexe nos sábados", () => {
    expect(["Quarta", " Terça ", "Sexta-feira", "Sábado", "Sábado 1"].map(diaPadrao)).toEqual(["Quarta-feira", "Terça-feira", "Sexta-feira", "Sábado", "Sábado 1"]);
  });
  it("recusa dia ou horário fora do padrão", () => {
    expect(erroNaFaixa("Quarta-feira", "09:00", "10:00", DIAS_MONITORIA)).toBeNull();
    expect(erroNaFaixa("Quarta", "09:00", "10:00", DIAS_MONITORIA)).toContain("lista");
    expect(erroNaFaixa("Quarta-feira", "9h", "10:00", DIAS_MONITORIA)).toContain("09:00");
    expect(erroNaFaixa("Quarta-feira", "10:00", "10:00", DIAS_MONITORIA)).toContain("depois");
  });
});
