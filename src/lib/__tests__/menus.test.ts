import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ABAS_ALUNO, MENU_ADMIN, abaAtiva, itemAtivo, menuDaGestao } from "../menus";
import { AREAS_PEDAGOGICAS, TODAS_AREAS, rotaDoPedagogico } from "../pedagogico";

const hrefs = (role: string, op = {}) => menuDaGestao(role, op).flatMap((g) => g.itens.map((i) => i.href));

describe("menus", () => {
  it("só leva a páginas que existem, sem repetir", () => {
    const todos = [
      hrefs("COORDENACAO"),
      hrefs("PROFESSOR", { professorDeRedacao: true }),
      hrefs("APOIO_PSICOSSOCIAL"),
      hrefs("MONITOR"),
      MENU_ADMIN.map((i) => i.href),
      ABAS_ALUNO.flatMap((a) => [a.href, ...(a.secoes ?? []).map((s) => s.href)]),
    ];
    for (const lista of todos) {
      expect(new Set(lista).size).toBe(lista.length);
      for (const h of lista) expect(existsSync(`src/app${h}/page.tsx`), h).toBe(true);
    }
  });
  it("não perde nenhuma opção que a coordenação já tinha", () => {
    for (const p of ["estudantes", "turmas", "professores", "materiais", "historias", "monitorias", "redacoes", "eventos", "avisos",
      "simulados", "questoes", "identidade", "artes", "frequencia", "formularios", "inscricoes", "usuarios"])
      expect(hrefs("COORDENACAO")).toContain(`/gestao/${p}`);
  });
  it("mostra ao apoio pedagógico os vestibulares e só as áreas ligadas", () => {
    expect(hrefs("APOIO_PEDAGOGICO")).toEqual(["/gestao", "/gestao/vestibular"]);
    expect(hrefs("APOIO_PEDAGOGICO", { areasPedagogicas: ["avisos"] })).toEqual(["/gestao", "/gestao/vestibular", "/gestao/avisos"]);
    const todas = hrefs("APOIO_PEDAGOGICO", { areasPedagogicas: TODAS_AREAS });
    expect(todas).toHaveLength(AREAS_PEDAGOGICAS.length + 2);
    expect(todas.every(rotaDoPedagogico)).toBe(true);
  });
  it("mostra redação só para professor de redação", () => {
    expect(hrefs("PROFESSOR")).not.toContain("/gestao/redacoes");
    expect(hrefs("PROFESSOR", { professorDeRedacao: true })).toContain("/gestao/redacoes");
  });
  it("marca onde a pessoa está", () => {
    expect(itemAtivo("/gestao", "/gestao/turmas")).toBe(false);
    expect(itemAtivo("/gestao/estudantes", "/gestao/estudantes/123")).toBe(true);
    expect(itemAtivo("/admin", "/admin/nucleos/novo")).toBe(true);
    const ativas = (p: string) => ABAS_ALUNO.filter((a) => abaAtiva(a, p)).map((a) => a.label);
    expect(ativas("/aluno/questoes/praticar")).toEqual(["Estudos"]);
    expect(ativas("/aluno/reunioes")).toEqual(["Apoio"]);
    expect(ativas("/aluno/carteirinha")).toEqual(["Perfil"]);
  });
});
