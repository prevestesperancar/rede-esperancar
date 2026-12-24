// Regras dos certificados que servem ao navegador e ao servidor.
export const CATEGORIAS = {
  ALUNO: { rotulo: "Alunos", detalhe: null },
  PROFESSOR: { rotulo: "Professores", detalhe: "Matéria" },
  VOLUNTARIO: { rotulo: "Voluntários", detalhe: "Função" },
} as const;
export type Categoria = keyof typeof CATEGORIAS;

export const MAXIMO_POR_VEZ = 200;
export const LIMITE_TEXTO = 700;

export const MAXIMO_CAMPOS = 6;
// `extras` guarda CPF, RG e o que mais for pedido, pela chave do campo.
export type PessoaCertificado = { nome: string; detalhe: string; horas: string; pessoaId: string | null; extras: Record<string, string> };
export type DadosEmissao = { categoria: Categoria; texto: string; localData: string; pessoas: PessoaCertificado[] };

// "Data de nascimento" vira {data de nascimento} no texto.
export const chaveDoCampo = (rotulo: string) => rotulo.trim().replace(/\s+/g, " ").toLowerCase();
const RESERVADOS = ["nome", "matéria", "função", "horas"];

export function conferirCampo(rotulo: string, atuais: string[]): string | null {
  const chave = chaveDoCampo(rotulo);
  if (!chave || chave.length > 30 || /[{},;]/.test(chave)) return "Use um nome curto para o dado, sem vírgulas nem chaves.";
  if (RESERVADOS.includes(chave)) return `"${rotulo.trim()}" já existe no certificado.`;
  if (atuais.some((c) => chaveDoCampo(c) === chave)) return `"${rotulo.trim()}" já está na lista.`;
  return atuais.length >= MAXIMO_CAMPOS ? `Dá para ter até ${MAXIMO_CAMPOS} dados a mais.` : null;
}

const bloco = (campos: string[]) => campos.map((c) => `, ${c} {${chaveDoCampo(c)}}`).join("");

// Põe os campos logo depois do nome: "Fulana, CPF 000, RG 000, participou…".
export function trocarCampos(texto: string, antes: string[], depois: string[]): string {
  const velho = `{nome}${bloco(antes)}`;
  const inteiro = antes.length > 0 && texto.includes(`${velho},`);
  if (inteiro || !antes.length) {
    const resto = inteiro ? `${velho},` : "{nome}";
    return texto.replace(resto, () => (depois.length ? `{nome}${bloco(depois)}${!inteiro && texto.includes("{nome},") ? "" : ","}` : "{nome}"));
  }
  // O texto em volta do nome foi mudado à mão: só acrescenta o que entrou ou tira o que saiu.
  let t = texto;
  for (const c of antes.filter((x) => !depois.includes(x))) t = t.replace(bloco([c]), "");
  for (const c of depois.filter((x) => !antes.includes(x))) t = t.replace("{nome}", () => `{nome}${bloco([c])}`);
  return t;
}

export function cpfFormatado(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3}\.\d{3})(\d)/, "$1.$2").replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, "$1-$2");
}

export function cpfValido(v: string): boolean {
  const d = v.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  return [9, 10].every((n) => {
    const soma = [...d.slice(0, n)].reduce((t, x, i) => t + Number(x) * (n + 1 - i), 0);
    return ((soma * 10) % 11) % 10 === Number(d[n]);
  });
}

// Só na hora do PDF os dados guardados entram no texto.
export const preencherExtras = (texto: string, extras: Record<string, string>) =>
  texto.replace(/\{([^{}]+)\}/g, (campo, chave: string) => (Object.hasOwn(extras, chave) ? extras[chave] : campo));

export function textoPadrao(categoria: Categoria, nucleo: string, inicio: string, fim: string, comHoras: boolean): string {
  const papel = {
    ALUNO: `participou das atividades do ${nucleo}`,
    PROFESSOR: `atuou como professor(a) de {matéria} voluntário(a) no ${nucleo}`,
    VOLUNTARIO: `atuou como {função} voluntário(a) no ${nucleo}`,
  }[categoria];
  const periodo = inicio && fim ? `, no período de ${dataCurta(inicio)} a ${dataCurta(fim)}` : "";
  return `Certificamos que {nome} ${papel}${periodo}${comHoras ? ", com carga horária total de {horas} horas" : ""}.`;
}

// "Certificado Fulana de Tal.pdf"; nomes iguais ganham um número.
export function nomesDosArquivos(nomes: string[]): string[] {
  const usados = new Map<string, number>();
  return nomes.map((n) => {
    const base = `Certificado ${n.replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim()}`;
    const vez = (usados.get(base.toLowerCase()) ?? 0) + 1;
    usados.set(base.toLowerCase(), vez);
    return `${base}${vez > 1 ? ` (${vez})` : ""}.pdf`;
  });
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
  const campos = (Array.isArray(b.campos) ? b.campos : []).map((c) => limpo(c, 40));
  for (const [i, c] of campos.entries()) {
    const erro = conferirCampo(c, campos.slice(0, i));
    if (erro) return { erro };
  }
  const chaves = campos.map(chaveDoCampo);
  const fora = chaves.findIndex((c) => !texto.includes(`{${c}}`));
  if (fora >= 0) return { erro: `Falta dizer onde entra ${campos[fora]}: escreva {${chaves[fora]}} no texto ou tire esse dado.` };
  const sobra = texto.match(/\{[^}]*\}/g)?.find((c) => ![...RESERVADOS, ...chaves].includes(c.slice(1, -1)));
  if (sobra) return { erro: `O texto tem um campo que não existe: ${sobra}` };
  const localData = limpo(b.localData, 120);
  if (!localData) return { erro: "Preencha a cidade e a data." };
  if (!Array.isArray(b.pessoas) || !b.pessoas.length) return { erro: "Escolha pelo menos uma pessoa ou adicione um nome." };
  if (b.pessoas.length > MAXIMO_POR_VEZ) return { erro: `Dá para gerar até ${MAXIMO_POR_VEZ} certificados por vez.` };
  const pessoas = b.pessoas.map((x): PessoaCertificado => {
    const p = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
    const e = (typeof p.extras === "object" && p.extras !== null ? p.extras : {}) as Record<string, unknown>;
    const semChaves = (v: unknown, max: number) => limpo(v, max).replace(/[{}]/g, "").replace(/\s+/g, " ");
    return {
      nome: semChaves(p.nome, 120), detalhe: semChaves(p.detalhe, 80), horas: limpo(p.horas, 6), pessoaId: limpo(p.pessoaId, 60) || null,
      extras: Object.fromEntries(chaves.map((c) => [c, c === "cpf" ? cpfFormatado(limpo(e[c], 30)) : semChaves(e[c], 80)])),
    };
  });
  if (pessoas.some((p) => p.nome.length < 2)) return { erro: "Há uma pessoa sem nome na lista." };
  if (texto.includes("{horas}")) {
    const sem = pessoas.find((p) => !/^\d{1,4}([.,]\d)?$/.test(p.horas));
    if (sem) return { erro: `Preencha a carga horária de ${sem.nome}, só com números.` };
  }
  for (const [i, c] of chaves.entries()) {
    const sem = pessoas.find((p) => !p.extras[c]);
    if (sem) return { erro: `Falta preencher ${campos[i]} de ${sem.nome}.` };
    const errado = c === "cpf" && pessoas.find((p) => !cpfValido(p.extras[c]));
    if (errado) return { erro: `O CPF de ${errado.nome} não existe. Confira os números.` };
  }
  return { dados: { categoria, texto, localData, pessoas } };
}
