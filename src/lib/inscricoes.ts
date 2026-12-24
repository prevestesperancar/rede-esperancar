// Regras da seleção de inscrições que servem ao navegador e ao servidor.
import { camposAtivos, temOpcoes, textoDaResposta, type Campo, type Respostas } from "./formularios";

export const SITUACOES = { PENDENTE: "Pendente", APROVADA: "Aprovada", ESPERA: "Lista de espera", RECUSADA: "Não selecionada" } as const;
export type Situacao = keyof typeof SITUACOES;
export const situacaoValida = (v: unknown): v is Situacao => typeof v === "string" && Object.hasOwn(SITUACOES, v);

export type Criterio = { campoId: string; opcao: string; pontos: number };
export type Candidato = {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  quando: string;
  idade: number | null;
  situacao: Situacao;
  avisadaEm: string | null;
  turma: { id: string; nome: string; periodo: string } | null;
  respostas: Record<string, string | string[]>; // sem dados sigilosos nem arquivos
};

export const perguntasDeEscolha = (campos: Campo[]) => camposAtivos(campos).filter((c) => temOpcoes(c) || c.tipo === "checkbox");
export const opcoesDe = (c: Campo) => (c.tipo === "checkbox" ? ["Sim", "Não"] : (c.opcoes ?? []));

// Descobre qual pergunta é o nome, o e-mail, o telefone e o nascimento, também nos formulários feitos do zero.
export function camposDaPessoa(campos: Campo[]) {
  const perguntas = campos.filter((c) => c.tipo !== "secao");
  const achar = (tipo: Campo["tipo"], ...rotulos: RegExp[]) => rotulos.map((r) => perguntas.find((c) => c.tipo === tipo && r.test(c.label))).find(Boolean);
  return {
    nome: achar("texto", /nome completo/i, /^\s*(seu )?nome\b(?! d[aeo])/i),
    email: perguntas.find((c) => c.tipo === "email") ?? achar("texto", /e-?mail/i),
    telefone: achar("texto", /whats|telefone|celular/i),
    nascimento: achar("data", /nascimento/i),
  };
}

export function idadeEm(nascimento: string, hoje: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento)) return null;
  const anos = Number(hoje.slice(0, 4)) - Number(nascimento.slice(0, 4)) - (hoje.slice(5) < nascimento.slice(5) ? 1 : 0);
  return anos >= 0 && anos < 120 ? anos : null;
}

export function dadosDaPessoa(campos: Campo[], r: Respostas) {
  const p = camposDaPessoa(campos);
  const ler = (c?: Campo) => (c ? textoDaResposta(r[c.id]).trim() : "");
  return { nome: ler(p.nome) || "Sem nome", email: ler(p.email), telefone: ler(p.telefone), nascimento: ler(p.nascimento) };
}

const escolheu = (v: string | string[] | undefined, opcao: string) => (Array.isArray(v) ? v.includes(opcao) : v === opcao);
export const pontosDe = (c: Pick<Candidato, "respostas">, criterios: Criterio[]) => criterios.reduce((t, k) => t + (escolheu(c.respostas[k.campoId], k.opcao) ? k.pontos : 0), 0);

export type Filtros = { busca: string; situacao: Situacao | ""; aviso: "" | "sim" | "nao"; idadeMin: string; idadeMax: string; respostas: Record<string, string[]> };
export const SEM_FILTROS: Filtros = { busca: "", situacao: "", aviso: "", idadeMin: "", idadeMax: "", respostas: {} };
const simples = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Dentro da mesma pergunta vale qualquer opção marcada; entre perguntas, todas precisam bater.
export function filtrar(lista: Candidato[], f: Filtros): Candidato[] {
  const busca = simples(f.busca.trim());
  return lista.filter(
    (c) =>
      (!busca || simples(`${c.nome} ${c.email} ${c.telefone}`).includes(busca)) &&
      (!f.situacao || c.situacao === f.situacao) &&
      (!f.aviso || (f.aviso === "sim") === !!c.avisadaEm) &&
      (!f.idadeMin || (c.idade !== null && c.idade >= Number(f.idadeMin))) &&
      (!f.idadeMax || (c.idade !== null && c.idade <= Number(f.idadeMax))) &&
      Object.entries(f.respostas).every(([id, ops]) => ops.length === 0 || ops.some((o) => escolheu(c.respostas[id], o)))
  );
}

export function conferirCriterios(bruto: unknown, campos: Campo[]): Criterio[] {
  if (!Array.isArray(bruto)) return [];
  const perguntas = perguntasDeEscolha(campos);
  return bruto
    .slice(0, 100)
    .map((k) => ({ campoId: String(k?.campoId ?? ""), opcao: String(k?.opcao ?? ""), pontos: Math.round(Number(k?.pontos)) }))
    .filter((k) => k.pontos !== 0 && Math.abs(k.pontos) <= 1000 && perguntas.some((c) => c.id === k.campoId && opcoesDe(c).includes(k.opcao)));
}

export type Encontro = { data: string; hora: string; local: string };
export type Aviso = { aula: Encontro; matricula: Encontro; documentos: string; mensagem: string };
const VAZIO: Encontro = { data: "", hora: "", local: "" };
export const AVISO_VAZIO: Aviso = { aula: VAZIO, matricula: VAZIO, documentos: "", mensagem: "" };

export function lerAviso(bruto: unknown): Aviso {
  const b = (bruto ?? {}) as Partial<Record<keyof Aviso, unknown>>;
  const t = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const encontro = (v: unknown): Encontro => { const e = (v ?? {}) as Partial<Encontro>; return { data: t(e.data, 10), hora: t(e.hora, 5), local: t(e.local, 500) }; };
  return { aula: encontro(b.aula), matricula: encontro(b.matricula), documentos: t(b.documentos, 3000), mensagem: t(b.mensagem, 3000) };
}

const preenchido = (e: Encontro) => !!(e.data || e.hora || e.local);
export function erroDoAviso(a: Aviso): string | null {
  for (const [nome, e] of [["da aula inaugural", a.aula], ["da matrícula", a.matricula]] as const) {
    if (preenchido(e) && !(/^\d{4}-\d{2}-\d{2}$/.test(e.data) && !Number.isNaN(Date.parse(e.data)) && /^\d{2}:\d{2}$/.test(e.hora) && e.local)) return `Complete data, horário e local ${nome}.`;
  }
  return preenchido(a.aula) || preenchido(a.matricula) ? null : "Informe a aula inaugural, a matrícula ou as duas.";
}

const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const quando = (e: Encontro) => `${new Date(`${e.data}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}, às ${e.hora.replace(/^0/, "").replace(":", "h").replace(/h00$/, "h")}`;

const PORTAL = "https://rede-esperancar.vercel.app/primeiro-acesso";

export function montarEmail(a: Aviso, p: { nome: string; nucleo: string; turma?: { nome: string; periodo: string } | null }) {
  const documentos = a.documentos.split("\n").map((d) => d.replace(/^[-•*\s]+/, "").trim()).filter(Boolean);
  const encontros = ([["Aula inaugural", a.aula], ["Matrícula", a.matricula]] as const).filter(([, e]) => preenchido(e));
  const ola = `Olá, ${p.nome.split(/\s+/)[0]}!`;
  const abre = `Temos uma ótima notícia: sua inscrição no ${p.nucleo} foi aprovada.`;
  const texto = [
    ola, abre,
    ...encontros.map(([t, e]) => `${t}\nQuando: ${quando(e)}\nOnde: ${e.local}`),
    documentos.length ? `Documentos para levar\n${documentos.map((d) => `- ${d}`).join("\n")}` : "",
    p.turma ? `Sua turma\n${p.turma.nome} (${p.turma.periodo})\n\nSeu acesso ao portal\nAbra ${PORTAL}, digite este mesmo e-mail e crie a sua senha com o código que vai chegar para você.` : "",
    a.mensagem, `Equipe ${p.nucleo}`,
  ].filter(Boolean).join("\n\n");
  const h = (t: string) => escapar(t).replace(/\n/g, "<br>");
  const html = `<div style="font-family:Arial,sans-serif;color:#14161f;max-width:520px;font-size:15px;line-height:1.5"><div style="height:8px;background:#f19700"></div><div style="padding:20px 4px"><p>${h(ola)}</p><p><strong>${h(abre)}</strong></p>${encontros
    .map(([t, e]) => `<div style="background:#f6f7f2;padding:14px 16px;margin:14px 0"><strong>${t}</strong><br>Quando: ${h(quando(e))}<br>Onde: ${h(e.local)}</div>`)
    .join("")}${documentos.length ? `<p><strong>Documentos para levar</strong></p><ul>${documentos.map((d) => `<li>${h(d)}</li>`).join("")}</ul>` : ""}${p.turma ? `<p><strong>Sua turma</strong><br>${h(`${p.turma.nome} (${p.turma.periodo})`)}</p><p><strong>Seu acesso ao portal</strong><br>Abra <a href="${PORTAL}">${PORTAL.replace("https://", "")}</a>, digite este mesmo e-mail e crie a sua senha com o código que vai chegar para você.</p>` : ""}${a.mensagem ? `<p>${h(a.mensagem)}</p>` : ""}<p>Equipe ${h(p.nucleo)}</p></div></div>`;
  return { assunto: `Sua inscrição foi aprovada | ${p.nucleo}`, texto, html };
}
