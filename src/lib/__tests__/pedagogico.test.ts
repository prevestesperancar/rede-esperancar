import { describe, expect, it } from "vitest";
import { areasValidas, rotaDoPedagogico } from "../pedagogico";

describe("apoio pedagógico", () => {
  it("abre as páginas das áreas dele", () => {
    for (const r of ["/gestao", "/gestao/perfil", "/gestao/turmas", "/gestao/estudantes/abc", "/gestao/redacoes/x", "/gestao/professores"])
      expect(rotaDoPedagogico(r), r).toBe(true);
  });
  it("nunca abre o que é só da coordenação, nem páginas desconhecidas", () => {
    for (const r of ["/gestao/usuarios", "/gestao/inscricoes", "/gestao/formularios", "/gestao/formularios/1/export", "/gestao/identidade", "/gestao/artes", "/gestao/historias", "/gestao/solicitacoes", "/gestao/professores/abc", "/gestao/turmas-novas", "/gestao/qualquer"])
      expect(rotaDoPedagogico(r), r).toBe(false);
  });
  it("ignora áreas inventadas", () => {
    expect(areasValidas(["usuarios", "avisos", "inscricoes"])).toEqual(["avisos"]);
    expect(areasValidas([])).toEqual([]);
  });
});
