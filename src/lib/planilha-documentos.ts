import { cpfFormatado, cpfValido } from "./certificados";
import { normalizarNome } from "./normalizar-nome";

export type Documentos = { cpf?: string; rg?: string };
type Aba = string[][];
type Linha = Documentos & { nome: string; email: string };

// Lê só nome, e-mail, CPF e RG, pelas colunas com esses títulos exatos. O resto da planilha é ignorado.
export function lerLinhas(abas: Aba[]): Linha[] {
  return abas.flatMap(([titulos = [], ...linhas]) => {
    const t = titulos.map(normalizarNome);
    const col = (...nomes: string[]) => t.findIndex((x) => nomes.includes(x));
    const nome = col("nome completo", "nome"), email = col("endereco de e-mail", "e-mail", "email"), cpf = col("cpf"), rg = col("rg");
    if (nome < 0 || (cpf < 0 && rg < 0)) return [];
    return linhas.flatMap((l): Linha[] => {
      if (!l[nome]?.trim()) return [];
      // Número digitado sem o zero da frente volta a ter 11 dígitos.
      const digitos = (l[cpf] ?? "").replace(/\D/g, "");
      const c = digitos.length >= 9 ? digitos.padStart(11, "0") : "";
      const r = (l[rg] ?? "").replace(/\s+/g, " ").trim();
      return [{
        nome: normalizarNome(l[nome]), email: (l[email] ?? "").trim().toLowerCase(),
        ...(cpfValido(c) ? { cpf: cpfFormatado(c) } : {}),
        ...(r.length <= 30 && r.replace(/\D/g, "").length >= 5 ? { rg: r } : {}),
      }];
    });
  });
}

// Junta pelo nome completo; sem nome igual, pelo e-mail. Se houver números diferentes para a mesma pessoa, não escolhe.
export function acharDocumentos(linhas: Linha[], pessoa: { nome: string; email: string }): Documentos {
  const doNome = linhas.filter((l) => l.nome === normalizarNome(pessoa.nome));
  const achadas = doNome.length ? doNome : linhas.filter((l) => l.email && l.email === pessoa.email.trim().toLowerCase());
  const unico = (k: "cpf" | "rg") => {
    const v = new Map(achadas.flatMap((l) => (l[k] ? [[l[k]!.replace(/[^\dx]/gi, "").toLowerCase(), l[k]!] as const] : [])));
    return v.size === 1 ? { [k]: [...v.values()][0] } : {};
  };
  return { ...unico("cpf"), ...unico("rg") };
}
