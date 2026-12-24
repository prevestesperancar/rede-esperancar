import { describe, expect, it } from "vitest";
import type { Campo } from "../formularios";
import { mesmaPessoa, perfilDaResposta } from "../inscricao-estudante";
import { montarModelo } from "../formularios-modelos";
import { AVISO_VAZIO, SEM_FILTROS, camposDaPessoa, conferirCriterios, erroDoAviso, filtrar, idadeEm, lerAviso, montarEmail, pontosDe, type Candidato } from "../inscricoes";

const pessoa = (id: string, respostas: Candidato["respostas"], extra: Partial<Candidato> = {}): Candidato => ({ id, nome: `Pessoa ${id}`, email: `${id}@x.test`, telefone: "", quando: "2027-01-01", idade: 17, situacao: "PENDENTE", avisadaEm: null, turma: null, respostas, ...extra });

describe("inscrições", () => {
  const { campos } = montarModelo("estudantes", "Núcleo X", []);
  it("acha nome, e-mail e nascimento nos modelos e nos formulários feitos do zero", () => {
    const p = camposDaPessoa(campos);
    expect([p.nome?.id, p.email?.id, p.telefone?.id, p.nascimento?.id]).toEqual(["nome", "email", "telefone", "nascimento"]);
    const t = (id: string, label: string): Campo => ({ id, label, tipo: "texto", obrigatorio: true });
    const q = camposDaPessoa([t("m", "Nome da mãe"), t("n", "Nome"), t("e", "Seu E-mail")]);
    expect([q.nome?.id, q.email?.id]).toEqual(["n", "e"]);
  });
  it("filtra por resposta, idade, situação e busca sem acento", () => {
    const l = [pessoa("a", { publica: "Sim", d: ["Física", "Química"] }, { nome: "José" }), pessoa("b", { publica: "Não" }, { idade: 30 }), pessoa("c", { publica: "Sim" }, { idade: null, situacao: "APROVADA" })];
    const ids = (f: Partial<typeof SEM_FILTROS>) => filtrar(l, { ...SEM_FILTROS, ...f }).map((c) => c.id);
    expect(ids({ respostas: { publica: ["Sim"] } })).toEqual(["a", "c"]);
    expect(ids({ respostas: { publica: ["Sim"], d: ["Química"] } })).toEqual(["a"]);
    expect(ids({ respostas: { publica: [] } })).toEqual(["a", "b", "c"]);
    expect(ids({ idadeMin: "18" })).toEqual(["b"]);
    expect(ids({ situacao: "APROVADA" })).toEqual(["c"]);
    expect(ids({ busca: "jose" })).toEqual(["a"]);
  });
  it("soma os pontos e descarta critério que não existe mais", () => {
    const k = conferirCriterios([{ campoId: "publica", opcao: "Sim", pontos: 3 }, { campoId: "publica", opcao: "Talvez", pontos: 9 }, { campoId: "cpf", opcao: "x", pontos: 9 }], campos);
    expect(k).toEqual([{ campoId: "publica", opcao: "Sim", pontos: 3 }]);
    expect(pontosDe(pessoa("a", { publica: "Sim" }), k)).toBe(3);
    expect(pontosDe(pessoa("a", {}), k)).toBe(0);
  });
  it("calcula a idade no dia do aniversário", () => {
    expect(idadeEm("2008-05-04", "2026-05-03")).toBe(17);
    expect(idadeEm("2008-05-04", "2026-05-04")).toBe(18);
    expect(idadeEm("", "2026-05-04")).toBeNull();
  });
  it("só envia com um encontro completo, e o e-mail não aceita código", () => {
    expect(erroDoAviso(AVISO_VAZIO)).toContain("Informe");
    expect(erroDoAviso(lerAviso({ aula: { data: "2027-03-06" } }))).toContain("aula inaugural");
    const a = lerAviso({ aula: { data: "2027-03-06", hora: "09:00", local: "Sala 1" }, documentos: "- RG\n\nCPF", mensagem: "<script>x</script>" });
    expect(erroDoAviso(a)).toBeNull();
    const m = montarEmail(a, { nome: "Ana Teste", nucleo: "Núcleo X" });
    expect(m.texto).toContain("Olá, Ana!");
    expect(m.texto).toContain("sábado, 6 de março de 2027, às 9h");
    expect(m.texto).toContain("- RG\n- CPF");
    expect(m.texto).not.toContain("Matrícula\n");
    expect(m.html).not.toContain("<script>");
    expect(m.texto).not.toContain("portal");
    expect(montarEmail(a, { nome: "Ana", nucleo: "X", turma: { nome: "Turma A", periodo: "Sábado" } }).texto).toContain("Turma A (Sábado)");
  });
  it("passa a resposta para o cadastro sem levar dado sigiloso", () => {
    const p = perfilDaResposta(campos, { nascimento: "2008-05-04", publica: "Sim", enem: "Não, será minha primeira vez", pessoas: "6 ou mais", trabalha: "Não trabalho", municipio: "Niterói", cpf: "111", rg: "222", conta: "333" });
    expect(p).toMatchObject({ escolaPublica: true, jaFezEnem: false, pessoasEmCasa: 6, trabalha: false, municipio: "Niterói", bairro: undefined });
    expect(p.dataNascimento?.toISOString()).toBe("2008-05-04T00:00:00.000Z");
    expect(JSON.stringify(p)).not.toMatch(/111|222|333/);
    expect(mesmaPessoa("José Silva", "jose da silva")).toBe(true);
    expect(mesmaPessoa("Ana Silva", "Bruno Silva")).toBe(false);
  });
});
