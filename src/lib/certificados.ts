// Regras dos certificados que servem ao navegador e ao servidor.
export const CATEGORIAS = {
  ALUNO: { rotulo: "Alunos", detalhe: null },
  PROFESSOR: { rotulo: "Professores", detalhe: "Matéria" },
  VOLUNTARIO: { rotulo: "Voluntários", detalhe: "Função" },
} as const;
export type Categoria = keyof typeof CATEGORIAS;

export const MAXIMO_POR_VEZ = 200;
export const LIMITE_TEXTO = 700;

export type PessoaCertificado = { nome: string; detalhe: string; horas: string; pessoaId: string | null };
export type DadosEmissao = { categoria: Categoria; texto: string; localData: string; pessoas: PessoaCertificado[] };

export function textoPadrao(categoria: Categoria, nucleo: string, inicio: string, fim: string, comHoras: boolean): string {
  const papel = {
    ALUNO: `participou das atividades do ${nucleo}`,
    PROFESSOR: `atuou como professor(a) voluntário(a) de {matéria} no ${nucleo}`,
    VOLUNTARIO: `atuou como voluntário(a) em {função} no ${nucleo}`,
  }[categoria];
  const periodo = inicio && fim ? `, no período de ${dataCurta(inicio)} a ${dataCurta(fim)}` : "";
  return `Certificamos que {nome} ${papel}${periodo}${comHoras ? ", com carga horária total de {horas} horas" : ""}.`;
}

const dataCurta = (dia: string) => dia.split("-").reverse().join("/");

export function dataPorExtenso(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  if (!a || !m || !d) return "";
  return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(a, m - 1, d));
}

// Troca os campos pelos dados da pessoa, menos {nome}, que o PDF põe em negrito.
// Sem matéria ou função, a frase sai sem esse trecho.
export function textoDaPessoa(modelo: string, p: PessoaCertificado): string {
  const detalhe = p.detalhe.trim();
  return modelo
    .replace(/( (?:de|em))? \{(?:matéria|função)\}/g, (_, liga = "") => (detalhe ? `${liga} ${detalhe}` : ""))
    .replaceAll("{horas}", p.horas.trim())
    .replace(/[ \t]+/g, " ")
    .trim();
}

const limpo = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, max) : "");

export function conferirEmissao(bruto: unknown): { erro: string } | { dados: DadosEmissao } {
  const b = (typeof bruto === "object" && bruto !== null ? bruto : {}) as Record<string, unknown>;
  const categoria = b.categoria as Categoria;
  if (typeof b.categoria !== "string" || !Object.hasOwn(CATEGORIAS, b.categoria)) return { erro: "Escolha para quem é o certificado." };
  const texto = limpo(b.texto, LIMITE_TEXTO + 1);
  if (texto.length > LIMITE_TEXTO) return { erro: `O texto pode ter até ${LIMITE_TEXTO} letras.` };
  if (!texto.includes("{nome}")) return { erro: "O texto precisa ter {nome}, no lugar onde entra o nome da pessoa." };
  const sobra = texto.match(/\{[^}]*\}/g)?.find((c) => !["{nome}", "{matéria}", "{função}", "{horas}"].includes(c));
  if (sobra) return { erro: `O texto tem um campo que não existe: ${sobra}` };
  const localData = limpo(b.localData, 120);
  if (!localData) return { erro: "Preencha a cidade e a data." };
  if (!Array.isArray(b.pessoas) || !b.pessoas.length) return { erro: "Escolha pelo menos uma pessoa ou adicione um nome." };
  if (b.pessoas.length > MAXIMO_POR_VEZ) return { erro: `Dá para gerar até ${MAXIMO_POR_VEZ} certificados por vez.` };
  const pessoas = b.pessoas.map((x): PessoaCertificado => {
    const p = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
    return { nome: limpo(p.nome, 120).replace(/\s+/g, " "), detalhe: limpo(p.detalhe, 80), horas: limpo(p.horas, 6), pessoaId: limpo(p.pessoaId, 60) || null };
  });
  if (pessoas.some((p) => p.nome.length < 2)) return { erro: "Há uma pessoa sem nome na lista." };
  if (texto.includes("{horas}")) {
    const sem = pessoas.find((p) => !/^\d{1,4}([.,]\d)?$/.test(p.horas));
    if (sem) return { erro: `Preencha a carga horária de ${sem.nome}, só com números.` };
  }
  return { dados: { categoria, texto, localData, pessoas } };
}
