import { classificarRacaCor, classificarRendaFamiliar } from "./estudante-opcoes";
import { diaLegivel, diaValido } from "./presenca";

// Acompanhamento de vestibulares: o que perguntar a cada estudante, e quando.
// Dias sempre como texto AAAA-MM-DD, no horário de Brasília.
export const EXAMES = {
  EQ1: { nome: "1º Exame de Qualificação da UERJ", curto: "1º EQ UERJ", em: "no" },
  EQ2: { nome: "2º Exame de Qualificação da UERJ", curto: "2º EQ UERJ", em: "no" },
  DISCURSIVA: { nome: "Prova discursiva da UERJ", curto: "Discursiva UERJ", em: "na" },
  ENEM: { nome: "ENEM", curto: "ENEM", em: "no" },
} as const;
export type TipoExame = keyof typeof EXAMES;
export const tipoValido = (t: unknown): t is TipoExame => typeof t === "string" && Object.hasOwn(EXAMES, t);

export type Prazo = { inicio: string; fim?: string };
export type Datas = Partial<Record<Marco, Prazo>> & { outras?: (Prazo & { titulo: string })[] };
export const MARCOS = {
  isencao: "Pedido de isenção",
  inscricao: "Inscrição",
  cotas: "Envio dos documentos da cota",
  prova: "Prova",
  resultado: "Resultado",
} as const;
export type Marco = keyof typeof MARCOS;
export const marcosDo = (tipo: string) => (Object.keys(MARCOS) as Marco[]).filter((m) => m !== "cotas" || tipo === "DISCURSIVA");

export type Exame = { id: string; tipo: TipoExame; ano: number; ativo: boolean; datas: Datas };
export type Resposta = {
  exameId: string; inscrito: boolean | null; isencao: string | null; cota: string | null;
  fez: boolean | null; conceito: string | null; notas: Notas | null; relembrarEm: string | null;
};
export type Etapa = "INSCRICAO" | "PROVA" | "RESULTADO";

export const ISENCOES = { CONSEGUI: "Sim, consegui a isenção", NEGADA: "Pedi, mas não consegui", NAO_PEDI: "Não pedi" } as const;
export const COTAS_UERJ = {
  NEGROS: "Negros (pretos e pardos), indígenas e quilombolas",
  PUBLICA: "Todo o ensino médio em escola pública",
  PCD: "PcD ou filhos de policiais e bombeiros mortos ou incapacitados em serviço",
  NAO: "Não me inscrevi em cota",
} as const;
export const CONCEITOS = ["A", "B", "C", "D", "E"] as const;
export const BONUS: Record<string, number> = { A: 20, B: 15, C: 10, D: 5 };

export type Notas = Record<string, number>;
export const CAMPOS_NOTA: Partial<Record<TipoExame, { id: string; rotulo: string; maximo: number }[]>> = {
  DISCURSIVA: [
    { id: "redacao", rotulo: "Redação", maximo: 20 },
    { id: "peso1", rotulo: "Específica de peso 1", maximo: 20 },
    { id: "peso2", rotulo: "Específica de peso 2", maximo: 20 },
  ],
  ENEM: [
    { id: "linguagens", rotulo: "Linguagens", maximo: 1000 },
    { id: "humanas", rotulo: "Ciências Humanas", maximo: 1000 },
    { id: "natureza", rotulo: "Ciências da Natureza", maximo: 1000 },
    { id: "matematica", rotulo: "Matemática", maximo: 1000 },
    { id: "redacao", rotulo: "Redação", maximo: 1000 },
  ],
};

export const nomeDoExame = (e: { tipo: TipoExame; ano: number }) => `${EXAMES[e.tipo].nome} · vestibular ${e.ano}`;
export const prazoLegivel = (p: Prazo) => (p.fim && p.fim !== p.inicio ? `${diaLegivel(p.inicio)} a ${diaLegivel(p.fim)}` : diaLegivel(p.inicio));
export const fimDo = (p: Prazo) => p.fim ?? p.inicio;
export function somarDias(dia: string, n: number) {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function lerDatas(json: string): Datas {
  try {
    return JSON.parse(json) as Datas;
  } catch {
    return {};
  }
}
export function lerNotas(json: string | null): Notas | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as Notas;
  } catch {
    return null;
  }
}

function lerPrazo(v: unknown, nome: string): Prazo | null | string {
  const { inicio, fim } = (v ?? {}) as { inicio?: unknown; fim?: unknown };
  if (!inicio && !fim) return null;
  if (typeof inicio !== "string" || !diaValido(inicio)) return `Preencha o primeiro dia de “${nome}”.`;
  if (!fim) return { inicio };
  if (typeof fim !== "string" || !diaValido(fim)) return `O último dia de “${nome}” não é uma data válida.`;
  if (fim < inicio) return `Em “${nome}”, o último dia vem antes do primeiro.`;
  return { inicio, fim };
}

// Devolve as datas limpas ou a frase do que precisa ser corrigido.
export function validarDatas(tipo: TipoExame, bruto: unknown): Datas | string {
  const v = (bruto ?? {}) as Record<string, unknown>, datas: Datas = {};
  for (const m of marcosDo(tipo)) {
    const p = lerPrazo(v[m], MARCOS[m]);
    if (typeof p === "string") return p;
    if (p) datas[m] = p;
  }
  if (!datas.inscricao?.fim) return "Preencha o primeiro e o último dia da inscrição.";
  if (!datas.prova) return "Preencha o dia da prova.";
  if (fimDo(datas.inscricao) >= datas.prova.inicio) return "A inscrição precisa terminar antes da prova.";
  if (datas.resultado && datas.resultado.inicio <= datas.prova.inicio) return "O resultado precisa vir depois da prova.";
  const outras: NonNullable<Datas["outras"]> = [];
  for (const o of Array.isArray(v.outras) ? v.outras.slice(0, 30) : []) {
    const titulo = String((o as { titulo?: unknown })?.titulo ?? "").trim().slice(0, 120);
    const p = lerPrazo(o, titulo || "outra data");
    if (typeof p === "string") return p;
    if (!p && !titulo) continue;
    if (!titulo) return "Dê um nome para cada data a mais.";
    if (!p) return `Preencha o dia de “${titulo}”.`;
    outras.push({ titulo, ...p });
  }
  if (outras.length) datas.outras = outras.sort((a, b) => a.inicio.localeCompare(b.inicio));
  return datas;
}

export const temResultado = (e: Pick<Exame, "tipo">, r: Pick<Resposta, "conceito" | "notas">) => (CAMPOS_NOTA[e.tipo] ? !!r.notas : !!r.conceito);

// Só vai à discursiva quem tirou de A a D em um dos dois exames de qualificação do mesmo ano.
function foraDaDiscursiva(e: Exame, exames: Exame[], respostas: Map<string, Resposta>) {
  const eqs = exames.filter((x) => x.ano === e.ano && (x.tipo === "EQ1" || x.tipo === "EQ2"));
  return eqs.length === 2 && eqs.every((x) => {
    const r = respostas.get(x.id);
    return !!r && (r.inscrito === false || r.fez === false || r.conceito === "E");
  });
}

// Até onde o estudante já pode responder em cada exame.
export function etapasAbertas(e: Exame, r: Resposta | undefined, hoje: string): Etapa[] {
  const { inscricao, prova, resultado } = e.datas;
  if (!inscricao || !prova || hoje < inscricao.inicio) return [];
  const etapas: Etapa[] = ["INSCRICAO"];
  if (r?.inscrito && hoje > fimDo(prova)) {
    etapas.push("PROVA");
    if (r.fez && resultado && hoje >= resultado.inicio) etapas.push("RESULTADO");
  }
  return etapas;
}

export function pendencias(exames: Exame[], lista: Resposta[], hoje: string): { exame: Exame; etapa: Etapa }[] {
  const respostas = new Map(lista.map((r) => [r.exameId, r]));
  return exames
    .filter((e) => e.ativo)
    .sort((a, b) => (a.datas.prova?.inicio ?? "").localeCompare(b.datas.prova?.inicio ?? ""))
    .flatMap((exame) => {
      const r = respostas.get(exame.id);
      if (r?.relembrarEm && hoje < r.relembrarEm) return [];
      if (exame.tipo === "DISCURSIVA" && foraDaDiscursiva(exame, exames, respostas)) return [];
      const falta = etapasAbertas(exame, r, hoje).find((etapa) =>
        etapa === "INSCRICAO" ? r?.inscrito == null : etapa === "PROVA" ? r?.fez == null : !temResultado(exame, r!)
      );
      return falta ? [{ exame, etapa: falta }] : [];
    });
}

export const inscricaoAberta = (e: Pick<Exame, "datas">, hoje: string) => !!e.datas.inscricao && hoje >= e.datas.inscricao.inicio && hoje <= fimDo(e.datas.inscricao);

type Mudanca = Partial<Omit<Resposta, "exameId">>;
const LIMPA = { isencao: null, cota: null, fez: null, conceito: null, notas: null };

// Confere a resposta do estudante e devolve o que gravar, ou a frase do que falta.
export function lerResposta(e: Exame, atual: Resposta | undefined, etapa: unknown, corpo: Record<string, unknown>, hoje: string): Mudanca | string {
  if (!etapasAbertas(e, atual, hoje).includes(etapa as Etapa)) return "Esta pergunta ainda não está aberta.";
  if (etapa === "INSCRICAO") {
    if (corpo.inscrito === "AINDA") {
      if (!inscricaoAberta(e, hoje)) return "A inscrição já encerrou. Marque se você se inscreveu ou não.";
      const fim = fimDo(e.datas.inscricao!), volta = somarDias(hoje, 4), vespera = somarDias(fim, -1);
      // Volta em 4 dias; perto do fim, na véspera do prazo e depois todo dia.
      return { inscrito: null, ...LIMPA, relembrarEm: volta <= vespera ? volta : hoje < vespera ? vespera : somarDias(hoje, 1) };
    }
    if (corpo.inscrito === "NAO") return { inscrito: false, ...LIMPA, relembrarEm: null };
    if (corpo.inscrito !== "SIM") return "Marque se você se inscreveu.";
    if (typeof corpo.isencao !== "string" || !Object.hasOwn(ISENCOES, corpo.isencao)) return "Marque se você teve isenção da taxa.";
    if (e.tipo !== "DISCURSIVA") return { inscrito: true, isencao: corpo.isencao, cota: null, relembrarEm: null };
    if (typeof corpo.cota !== "string" || !Object.hasOwn(COTAS_UERJ, corpo.cota)) return "Marque se você se inscreveu em alguma cota.";
    return { inscrito: true, isencao: corpo.isencao, cota: corpo.cota, relembrarEm: null };
  }
  if (etapa === "PROVA") {
    if (corpo.fez !== "SIM" && corpo.fez !== "NAO") return "Marque se você fez a prova.";
    return corpo.fez === "SIM" ? { fez: true } : { fez: false, conceito: null, notas: null, relembrarEm: null };
  }
  if (corpo.ainda === true) return { relembrarEm: somarDias(hoje, 3) };
  const campos = CAMPOS_NOTA[e.tipo];
  if (!campos) {
    if (!CONCEITOS.includes(corpo.conceito as "A")) return "Marque o conceito que você tirou.";
    return { conceito: corpo.conceito as string, relembrarEm: null };
  }
  const notas: Notas = {};
  for (const c of campos) {
    const texto = String((corpo.notas as Record<string, unknown> | undefined)?.[c.id] ?? "").trim().replace(",", ".");
    const n = Number(texto);
    if (!texto || !/^\d{1,4}(\.\d{1,2})?$/.test(texto) || n > c.maximo) return `Em “${c.rotulo}”, escreva a nota de 0 a ${c.maximo}.`;
    notas[c.id] = n;
  }
  return { notas, relembrarEm: null };
}

// Total da UERJ: redação + específica de peso 1 + 2 × específica de peso 2 + bônus do melhor conceito.
export function totalUerj(notas: Notas | null, conceitos: (string | null | undefined)[]) {
  if (!notas) return null;
  const bonus = Math.max(0, ...conceitos.map((c) => (c ? (BONUS[c] ?? 0) : 0)));
  return notas.redacao + notas.peso1 + 2 * notas.peso2 + bonus;
}

// Regulamento de Cotas da UERJ, Vestibular 2027: renda bruta por pessoa de até um salário mínimo e meio.
export const RENDA_MAXIMA_COTA = "R$ 2.431,50";
export type DadosCota = { rendaFamiliar: string | null; racaCor: string | null; escolaPublica: boolean | null };
export type Direito = { situacao: "PROVAVEL" | "CONFERIR" | "SEM_INDICIO"; grupos: ("NEGROS" | "PUBLICA")[]; falta: string[] };

// É um indício, nunca uma decisão: quem decide é a UERJ, pelos documentos.
// A inscrição não pergunta sobre PcD, quilombola nem filhos de policiais, e por isso nunca se diz “não tem direito”.
export function direitoACota(d: DadosCota): Direito {
  const renda = classificarRendaFamiliar(d.rendaFamiliar ?? "");
  const raca = classificarRacaCor(d.racaCor ?? "");
  const rendaAlta = renda === "Acima de R$ 2.000", rendaOk = !!renda && !rendaAlta && !renda.startsWith("Prefiro");
  const grupos: Direito["grupos"] = [];
  if (raca === "Preta" || raca === "Parda" || raca === "Indígena") grupos.push("NEGROS");
  if (d.escolaPublica === true) grupos.push("PUBLICA");
  const falta = [...(rendaOk ? [] : ["renda por pessoa da família"]), ...(raca ? [] : ["raça/cor"]), ...(d.escolaPublica === null ? ["escola pública"] : [])];
  if (grupos.length) return { situacao: rendaOk ? "PROVAVEL" : "CONFERIR", grupos, falta: rendaOk ? [] : falta.slice(0, 1) };
  return { situacao: falta.length && !(rendaAlta && falta.length === 1) ? "CONFERIR" : "SEM_INDICIO", grupos, falta };
}

// Inscreveu-se na discursiva sem cota, mas o cadastro indica que pode ter direito.
export const perdeuCota = (r: Pick<Resposta, "inscrito" | "cota"> | undefined, d: Direito) => r?.inscrito === true && r.cota === "NAO" && d.situacao === "PROVAVEL";

export type Lembrete = { marco: string; titulo: string; texto: string; quem: "TODOS" | "SEM_INSCRICAO" | "SEM_COTA" };
export function lembretesDoDia(e: Exame, hoje: string): Lembrete[] {
  const nome = EXAMES[e.tipo].curto, { isencao, inscricao, cotas } = e.datas, l: Lembrete[] = [];
  const ate = (p: Prazo) => `até ${diaLegivel(fimDo(p)).slice(0, 5)}`;
  const abriu = (p: Prazo) => hoje >= p.inicio && hoje <= somarDias(p.inicio, 1) && hoje <= fimDo(p);
  const acaba = (p: Prazo) => p.inicio < somarDias(fimDo(p), -2) && hoje >= somarDias(fimDo(p), -2) && hoje <= fimDo(p);
  if (isencao && abriu(isencao)) l.push({ marco: "isencao-abriu", titulo: `${nome}: isenção aberta`, texto: `Peça a isenção da taxa ${ate(isencao)}.`, quem: "TODOS" });
  if (isencao && acaba(isencao)) l.push({ marco: "isencao-acaba", titulo: `${nome}: isenção acabando`, texto: `O pedido de isenção da taxa vai só ${ate(isencao)}.`, quem: "TODOS" });
  if (inscricao && abriu(inscricao)) l.push({ marco: "inscricao-abriu", titulo: `${nome}: inscrição aberta`, texto: `Faça sua inscrição ${ate(inscricao)}.`, quem: "TODOS" });
  if (inscricao && acaba(inscricao)) l.push({ marco: "inscricao-acaba", titulo: `${nome}: inscrição acabando`, texto: `A inscrição vai só ${ate(inscricao)}.`, quem: "SEM_INSCRICAO" });
  if (cotas && abriu(cotas)) l.push({ marco: "cotas-abriu", titulo: "UERJ: prazo das cotas aberto", texto: `Veja no app se você pode ter direito e envie os documentos ${ate(cotas)}.`, quem: "TODOS" });
  if (cotas && acaba(cotas)) l.push({ marco: "cotas-acaba", titulo: "UERJ: prazo das cotas acabando", texto: `Confira no app. Os documentos vão só ${ate(cotas)}.`, quem: "SEM_COTA" });
  return l;
}

// Exame com prazo de cota aberto ou chegando (30 dias) para quem pode ter direito e ainda não marcou cota.
export function cotaParaAvisar(exames: Exame[], respostas: Resposta[], direito: Direito, hoje: string) {
  if (direito.situacao === "SEM_INDICIO") return undefined;
  const mapa = new Map(respostas.map((r) => [r.exameId, r]));
  return exames.find((e) => {
    const p = e.datas.cotas, r = mapa.get(e.id);
    return e.ativo && !!p && hoje >= somarDias(p.inicio, -30) && hoje <= fimDo(p) && r?.inscrito !== false && (!r?.cota || r.cota === "NAO") && !foraDaDiscursiva(e, exames, mapa);
  });
}

// Próximas provas para a contagem regressiva do portal.
export const proximasProvas = (exames: Exame[], hoje: string) =>
  exames.flatMap((e) => (e.ativo && e.datas.prova && e.datas.prova.inicio >= hoje ? [{ id: e.id, nome: `${EXAMES[e.tipo].curto} ${e.ano}`, dia: e.datas.prova.inicio }] : [])).sort((a, b) => a.dia.localeCompare(b.dia));
