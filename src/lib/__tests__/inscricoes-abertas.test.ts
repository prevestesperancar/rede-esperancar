import { describe, expect, it } from "vitest";
import { inscricoesAbertas, temVaga } from "../inscricoes-abertas";

const f = (inscricao: string) => ({ id: inscricao, titulo: inscricao, inscricao });
const turma = (capacidade: number, n: number) => ({ capacidade, _count: { matriculas: n } });

describe("inscrições abertas no site", () => {
  it("sem formulário e sem turma, está encerrado", () => expect(temVaga(inscricoesAbertas([], []))).toBe(false));
  it("formulário de voluntários não abre vaga de estudante", () => {
    const a = inscricoesAbertas([f("VOLUNTARIOS")], []);
    expect(temVaga(a)).toBe(false);
    expect(a.voluntarios).toHaveLength(1);
  });
  it("formulário de estudantes abre, mesmo com a turma cheia", () => expect(temVaga(inscricoesAbertas([f("ESTUDANTES")], [turma(50, 50)]))).toBe(true));
  it("sem formulário, vale a turma com vaga", () => {
    expect(temVaga(inscricoesAbertas([], [turma(30, 29)]))).toBe(true);
    expect(temVaga(inscricoesAbertas([], [turma(30, 30)]))).toBe(false);
  });
});
