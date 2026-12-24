// Regras puras para guardar o envio de um formulário na pasta da pessoa.
import { camposAtivos, ehArquivo, semRespostaVisivel, textoDaResposta, vazio, type Campo, type Respostas } from "./formularios";
import { mesmaPessoa } from "./inscricao-estudante";
import { nomeDeArquivo } from "./presenca";

export type Conhecido = { id: string; nome: string; email: string; nascimento: string };
const simples = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");

// Primeiro o e-mail (com o mesmo primeiro nome, por causa de irmãos); sem ele, o nome completo, se for de uma pessoa só.
export function acharEstudante(lista: Conhecido[], p: { nome: string; email: string; nascimento: string }): Conhecido | null {
  const email = p.email.trim().toLowerCase();
  const porEmail = email ? lista.find((e) => e.email.toLowerCase() === email && mesmaPessoa(e.nome, p.nome)) : undefined;
  if (porEmail) return porEmail;
  const nome = simples(p.nome);
  if (!nome.includes(" ") || nome === "sem nome") return null;
  const iguais = lista.filter((e) => simples(e.nome) === nome);
  if (iguais.length !== 1) return null;
  const [e] = iguais;
  return e.nascimento && p.nascimento && e.nascimento !== p.nascimento ? null : e;
}

const EXTENSAO: Record<string, string> = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png" };
export const nomeDoAnexo = (rotulo: string, mime: string) => `${nomeDeArquivo(rotulo.replace(/[\s*:?.]+$/, "").slice(0, 90))}${EXTENSAO[mime] ?? ""}`;

export type Linha = { secao: string } | { pergunta: string; resposta: string };

// CPF, conta bancária e o que mais for sigiloso não entram no PDF: continuam só na tela de respostas.
export function linhasDaResposta(campos: Campo[], r: Respostas): Linha[] {
  const linhas: Linha[] = [];
  let secao: string | null = null;
  for (const c of [...camposAtivos(campos), ...campos.filter((x) => x.removido)]) {
    if (c.tipo === "secao") { secao = c.label; continue; }
    const v = r[c.id];
    if (vazio(v)) continue;
    if (secao) linhas.push({ secao });
    secao = null;
    const data = c.tipo === "data" && typeof v === "string" ? v.split("-").reverse().join("/") : null;
    linhas.push({ pergunta: c.label, resposta: c.sigiloso ? semRespostaVisivel : ehArquivo(v) ? "Arquivo guardado nesta mesma pasta." : (data ?? textoDaResposta(v)) });
  }
  return linhas;
}
