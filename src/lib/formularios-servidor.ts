import { randomUUID } from "node:crypto";
import { abrirSelo, selar } from "@/lib/bilhete";
import { prisma } from "@/lib/prisma";
import { cifrar, decifrar } from "@/lib/sigilo";
import { apagarObjetos, copiarObjeto, enderecoDeEnvio, formatoReal, listarObjetos, tamanhoReal } from "@/lib/drive-armazem";
import {
  TAMANHO_MAXIMO_ANEXO, TIPOS_DE_ANEXO, camposAtivos, camposDoCaminho, ehArquivo, erroDaResposta, lerCampos, vazio, type Arquivo, type Respostas, type Valor,
} from "@/lib/formularios";

export class ErroFormulario extends Error {}

// Anexos entram numa área de espera e só vão para o lugar final quando o formulário é enviado.
const ESPERA = "formularios/espera/";
const VALIDADE = 24 * 3600_000;
const LIMITE_ESPERA = 1000 * 1000 * 1000;
type Bilhete = { formularioId: string; campoId: string; chave: string; nome: string; mime: string; ate: number };

export async function prepararAnexo(p: { formularioId: string; campoId: string; nome: string; mime: string; tamanho: number }) {
  const f = await prisma.formularioCustom.findUnique({ where: { id: p.formularioId }, select: { ativo: true, campos: true } });
  if (!f?.ativo || !camposAtivos(lerCampos(f.campos)).some((c) => c.id === p.campoId && c.tipo === "arquivo")) throw new ErroFormulario("Este formulário não está recebendo arquivos.");
  if (!TIPOS_DE_ANEXO.includes(p.mime)) throw new ErroFormulario("Envie uma foto (JPG ou PNG) ou um PDF.");
  if (!(p.tamanho > 0) || p.tamanho > TAMANHO_MAXIMO_ANEXO) throw new ErroFormulario("O arquivo pode ter até 10 MB.");
  // Limpa o que ficou de envios abandonados e segura abusos.
  const espera = await listarObjetos(ESPERA);
  const vencidos = espera.filter((o) => Date.now() - o.quando > VALIDADE);
  if (vencidos.length) await apagarObjetos(vencidos.map((o) => o.chave)).catch(() => {});
  if (espera.length - vencidos.length >= 900 || espera.reduce((t, o) => t + o.tamanho, 0) > LIMITE_ESPERA) throw new ErroFormulario("Muitos envios ao mesmo tempo. Tente de novo mais tarde.");
  const chave = `${ESPERA}${randomUUID()}`;
  const nome = p.nome.replace(/[/\\\p{Cc}\p{Cf}]/gu, "").trim().slice(-150) || "arquivo";
  const bilhete: Bilhete = { formularioId: p.formularioId, campoId: p.campoId, chave, nome, mime: p.mime, ate: Date.now() + VALIDADE / 2 };
  return { url: await enderecoDeEnvio(chave, p.mime), bilhete: selar("formulario", bilhete) };
}

async function receberAnexo(formularioId: string, campoId: string, texto: string): Promise<Arquivo & { origem: string }> {
  const b = abrirSelo<Bilhete>("formulario", texto);
  if (!b || b.formularioId !== formularioId || b.campoId !== campoId || b.ate < Date.now()) throw new ErroFormulario("Envie o arquivo de novo.");
  const tamanho = await tamanhoReal(b.chave);
  if (!tamanho) throw new ErroFormulario(`O arquivo “${b.nome}” não chegou inteiro. Envie de novo.`);
  const mime = tamanho <= TAMANHO_MAXIMO_ANEXO ? await formatoReal(b.chave) : null;
  if (!mime) {
    await apagarObjetos([b.chave]).catch(() => {});
    throw new ErroFormulario(`O arquivo “${b.nome}” não é uma foto ou PDF válido de até 10 MB.`);
  }
  return { origem: b.chave, chave: `formularios/${formularioId}/${randomUUID()}`, nome: b.nome, mime, tamanho };
}

// Devolve os erros por pergunta ou o código da resposta guardada.
export async function guardarResposta(formularioId: string, enviado: Record<string, unknown>): Promise<{ erros: Record<string, string> } | { id: string }> {
  const f = await prisma.formularioCustom.findUnique({ where: { id: formularioId } });
  if (!f?.ativo) throw new ErroFormulario("Este formulário não está mais recebendo respostas.");
  const campos = camposDoCaminho(lerCampos(f.campos), enviado);
  const erros: Record<string, string> = {};
  const respostas: Record<string, Valor | { cifrado: string }> = {};
  for (const c of campos) {
    const v = enviado[c.id];
    // O anexo chega como bilhete assinado; aqui só importa se veio.
    const erro = erroDaResposta(c, c.tipo === "arquivo" && typeof v === "string" && v ? {} : v);
    if (erro) erros[c.id] = erro;
    else if (!vazio(v) && c.tipo !== "arquivo") respostas[c.id] = c.sigiloso ? cifrar(v as string) : (v as Valor);
  }
  if (Object.keys(erros).length) return { erros };

  const anexos: (Arquivo & { origem: string })[] = [];
  for (const c of campos.filter((x) => x.tipo === "arquivo" && !vazio(enviado[x.id]))) {
    const a = await receberAnexo(formularioId, c.id, enviado[c.id] as string);
    anexos.push(a);
    respostas[c.id] = { chave: a.chave, nome: a.nome, mime: a.mime, tamanho: a.tamanho };
  }
  let id: string;
  try {
    await Promise.all(anexos.map((a) => copiarObjeto(a.origem, a.chave)));
    ({ id } = await prisma.formularioResposta.create({ data: { formularioId, respostas: JSON.stringify(respostas) }, select: { id: true } }));
  } catch (e) {
    await apagarObjetos(anexos.map((a) => a.chave)).catch(() => {});
    throw e;
  }
  if (anexos.length) await apagarObjetos(anexos.map((a) => a.origem)).catch(() => {});
  return { id };
}

export const lerRespostas = (json: string): Respostas =>
  Object.fromEntries(Object.entries(JSON.parse(json) as Record<string, unknown>).map(([k, v]) => [k, decifrar(v) as Valor]));

export const anexosDe = (json: string) => Object.values(JSON.parse(json) as Record<string, unknown>).filter(ehArquivo).map((a) => a.chave);
