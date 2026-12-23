import { describe, expect, it } from "vitest";
import { conflitosDaAula, emHora, emMinutos, type AulaDaGrade } from "../conflitos-grade";
import { menuDaGestao } from "../menus";
import { nomeCurto, rotaDoMonitor } from "../monitor";

const aula = (o: Partial<AulaDaGrade> = {}): AulaDaGrade => ({
  id: "a", turmaId: "t1", turma: "T1", disciplina: "Matemática", professorId: "p", professor: "Ana",
  diaSemana: "Sábado 1", horaInicio: "09:00", horaFim: "10:00", ...o,
});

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
    const m = { diaSemana: "Sábado", horaInicio: "09:00", horaFim: "09:30" };
    expect(conflitosDaAula(aula(), [], [m])).toHaveLength(1);
    expect(conflitosDaAula(aula({ diaSemana: "Domingo" }), [], [m])).toEqual([]);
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
