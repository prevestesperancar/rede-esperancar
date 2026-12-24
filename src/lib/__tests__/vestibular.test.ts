import { describe, expect, it } from "vitest";
import { direitoACota, lembretesDoDia, lerResposta, pendencias, perdeuCota, totalUerj, validarDatas, type Exame, type Resposta } from "../vestibular";

const exame = (tipo: Exame["tipo"], datas: Exame["datas"], ativo = true): Exame => ({ id: tipo, tipo, ano: 2027, ativo, datas });
const EQ1 = exame("EQ1", { inscricao: { inicio: "2026-04-16", fim: "2026-05-06" }, prova: { inicio: "2026-06-07" }, resultado: { inicio: "2026-06-20" } });
const EQ2 = exame("EQ2", { inscricao: { inicio: "2026-07-17", fim: "2026-08-07" }, prova: { inicio: "2026-09-06" }, resultado: { inicio: "2026-09-11" } });
const DISC = exame("DISCURSIVA", { inscricao: { inicio: "2026-09-12", fim: "2026-10-07" }, cotas: { inicio: "2026-09-12", fim: "2026-10-08" }, prova: { inicio: "2026-11-29" }, resultado: { inicio: "2026-12-18" } });
const r = (exameId: string, m: Partial<Resposta> = {}): Resposta => ({ exameId, inscrito: null, isencao: null, cota: null, fez: null, conceito: null, notas: null, relembrarEm: null, ...m });
const etapas = (l: Resposta[], hoje: string, ex = [EQ1, EQ2, DISC]) => pendencias(ex, l, hoje).map((p) => `${p.exame.tipo}:${p.etapa}`);

describe("o que perguntar", () => {
  it("segue as datas do admin", () => {
    expect(etapas([], "2026-04-15")).toEqual([]);
    expect(etapas([], "2026-04-16")).toEqual(["EQ1:INSCRICAO"]);
    const inscrito = [r("EQ1", { inscrito: true, isencao: "NAO_PEDI" })];
    expect(etapas(inscrito, "2026-06-07")).toEqual([]);
    expect(etapas(inscrito, "2026-06-08")).toEqual(["EQ1:PROVA"]);
    expect(etapas([r("EQ1", { inscrito: true, fez: true })], "2026-06-19")).toEqual([]);
    expect(etapas([r("EQ1", { inscrito: true, fez: true })], "2026-06-20")).toEqual(["EQ1:RESULTADO"]);
    expect(etapas([r("EQ1", { inscrito: true, fez: true, conceito: "B" })], "2026-06-20")).toEqual([]);
    expect(etapas([r("EQ1", { inscrito: false })], "2026-06-20")).toEqual([]);
  });
  it("exame desligado não pergunta, e o lembrete espera o dia", () => {
    expect(etapas([], "2026-04-20", [{ ...EQ1, ativo: false }])).toEqual([]);
    expect(etapas([r("EQ1", { relembrarEm: "2026-04-22" })], "2026-04-21")).toEqual([]);
    expect(etapas([r("EQ1", { relembrarEm: "2026-04-22" })], "2026-04-22")).toEqual(["EQ1:INSCRICAO"]);
  });
  it("não pergunta da discursiva a quem não passou nos dois exames", () => {
    expect(etapas([r("EQ1", { inscrito: false }), r("EQ2", { inscrito: true, fez: true, conceito: "E" })], "2026-09-20")).toEqual([]);
    expect(etapas([r("EQ1", { inscrito: true, fez: true, conceito: "D" }), r("EQ2", { inscrito: false })], "2026-09-20")).toEqual(["DISCURSIVA:INSCRICAO"]);
  });
});

describe("respostas", () => {
  it("“ainda vou” só vale com a inscrição aberta e volta antes do fim", () => {
    const volta = (hoje: string) => lerResposta(EQ1, undefined, "INSCRICAO", { inscrito: "AINDA" }, hoje);
    expect(volta("2026-04-16")).toMatchObject({ relembrarEm: "2026-04-20" });
    expect(volta("2026-05-03")).toMatchObject({ relembrarEm: "2026-05-05" });
    expect(volta("2026-05-05")).toMatchObject({ relembrarEm: "2026-05-06" });
    expect(volta("2026-05-06")).toMatchObject({ relembrarEm: "2026-05-07" });
    expect(volta("2026-05-07")).toMatch(/encerrou/);
  });
  it("cobra isenção e, na discursiva, a cota", () => {
    expect(lerResposta(EQ1, undefined, "INSCRICAO", { inscrito: "SIM" }, "2026-04-20")).toMatch(/isenção/);
    expect(lerResposta(DISC, undefined, "INSCRICAO", { inscrito: "SIM", isencao: "CONSEGUI" }, "2026-09-20")).toMatch(/cota/);
    expect(lerResposta(DISC, undefined, "INSCRICAO", { inscrito: "SIM", isencao: "CONSEGUI", cota: "PUBLICA" }, "2026-09-20")).toMatchObject({ cota: "PUBLICA" });
    expect(lerResposta(DISC, undefined, "INSCRICAO", { inscrito: "SIM", isencao: "constructor", cota: "NAO" }, "2026-09-20")).toMatch(/isenção/);
  });
  it("mudar para “não me inscrevi” limpa o resto, e etapa futura é recusada", () => {
    expect(lerResposta(EQ1, r("EQ1", { inscrito: true, fez: true, conceito: "A" }), "INSCRICAO", { inscrito: "NAO" }, "2026-07-01")).toMatchObject({ inscrito: false, conceito: null, fez: null });
    expect(lerResposta(EQ1, r("EQ1", { inscrito: true }), "PROVA", { fez: "SIM" }, "2026-06-01")).toMatch(/ainda não/);
  });
  it("confere as notas", () => {
    const feita = r("DISCURSIVA", { inscrito: true, fez: true });
    const nota = (notas: object) => lerResposta(DISC, feita, "RESULTADO", { notas }, "2026-12-20");
    expect(nota({ redacao: "15,5", peso1: "10", peso2: "12.25" })).toEqual({ notas: { redacao: 15.5, peso1: 10, peso2: 12.25 }, relembrarEm: null });
    expect(nota({ redacao: "21", peso1: "1", peso2: "1" })).toMatch(/Redação/);
    expect(nota({ redacao: "2", peso1: "", peso2: "1" })).toMatch(/peso 1/);
    expect(totalUerj({ redacao: 15.5, peso1: 10, peso2: 12.25 }, ["D", "B", null])).toBe(65);
  });
});

describe("direito à cota", () => {
  const d = (rendaFamiliar: string | null, racaCor: string | null, escolaPublica: boolean | null) => direitoACota({ rendaFamiliar, racaCor, escolaPublica });
  it("usa renda, raça/cor e escola", () => {
    expect(d("De R$ 1.000 a R$ 2.000", "Branca", true)).toMatchObject({ situacao: "PROVAVEL", grupos: ["PUBLICA"] });
    expect(d("Até R$ 218", "Parda", false)).toMatchObject({ situacao: "PROVAVEL", grupos: ["NEGROS"] });
    expect(d("Até R$ 218", "Branca", false).situacao).toBe("SEM_INDICIO");
  });
  it("na dúvida pede para conferir", () => {
    expect(d("Acima de R$ 2.000", "Preta", true).situacao).toBe("CONFERIR");
    expect(d(null, "Preta", true).situacao).toBe("CONFERIR");
    expect(d(null, null, null)).toMatchObject({ situacao: "CONFERIR", falta: ["renda por pessoa da família", "raça/cor", "escola pública"] });
    expect(d("Acima de R$ 2.000", "Branca", false).situacao).toBe("SEM_INDICIO");
  });
  it("alerta quem se inscreveu sem cota", () => {
    const direito = d("Até R$ 218", "Parda", true);
    expect(perdeuCota(r("DISCURSIVA", { inscrito: true, cota: "NAO" }), direito)).toBe(true);
    expect(perdeuCota(r("DISCURSIVA", { inscrito: true, cota: "PUBLICA" }), direito)).toBe(false);
  });
});

describe("datas do admin", () => {
  const ok = { inscricao: { inicio: "2026-04-16", fim: "2026-05-06" }, prova: { inicio: "2026-06-07" } };
  it("aceita as certas e explica as erradas", () => {
    expect(validarDatas("EQ1", { ...ok, cotas: { inicio: "2026-01-01" } })).toEqual(ok);
    expect(validarDatas("EQ1", { ...ok, prova: { inicio: "2026-05-01" } })).toMatch(/antes da prova/);
    expect(validarDatas("EQ1", { ...ok, inscricao: { inicio: "2026-05-06", fim: "2026-04-01" } })).toMatch(/antes do primeiro/);
    expect(validarDatas("EQ1", { ...ok, resultado: { inicio: "2026-06-01" } })).toMatch(/resultado/);
    expect(validarDatas("EQ1", { ...ok, outras: [{ titulo: "Recurso", inicio: "2026-06-31" }] })).toMatch(/Recurso/);
  });
  it("lembra na abertura e perto do fim", () => {
    expect(lembretesDoDia(DISC, "2026-09-12").map((l) => l.marco)).toEqual(["inscricao-abriu", "cotas-abriu"]);
    expect(lembretesDoDia(DISC, "2026-10-06").map((l) => l.marco)).toEqual(["inscricao-acaba", "cotas-acaba"]);
    expect(lembretesDoDia(DISC, "2026-09-25")).toEqual([]);
  });
});
