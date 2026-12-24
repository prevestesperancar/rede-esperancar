"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { auth } from "@/lib/auth";
import { arquivarSemFalhar, tirarDoDrive } from "@/lib/drive-site";
import { prisma } from "@/lib/prisma";
import { apagarObjetos } from "@/lib/drive-armazem";
import { urlPublica } from "@/lib/r2";
import { avisoDeLacuna, conferirCampos, lerCampos, tipoDeInscricao, vazio, type Campo } from "@/lib/formularios";
import { MODELOS, montarModelo, type Modelo, type ModeloId } from "@/lib/formularios-modelos";
import { limparTexto } from "@/lib/texto-rico";
import { ErroFormulario, anexosDe, guardarResposta } from "@/lib/formularios-servidor";

const COORDENACAO_ROLES = ["COORDENACAO", "ADMIN"];

async function requireCoordenacao() {
  const session = await auth();
  if (!session?.user?.nucleoId || !COORDENACAO_ROLES.includes(session.user.role)) throw new Error("Não autorizado.");
  return { ...session.user, nucleoId: session.user.nucleoId };
}

async function doMeuNucleo(formularioId: string) {
  const user = await requireCoordenacao();
  const formulario = await prisma.formularioCustom.findFirst({ where: { id: String(formularioId), nucleoId: user.nucleoId } });
  if (!formulario) throw new Error("Formulário não encontrado neste núcleo.");
  return formulario;
}

const atualizar = (id: string) => {
  revalidatePath("/gestao/formularios");
  revalidatePath("/gestao/inscricoes");
  revalidatePath(`/gestao/formularios/${id}`);
};

// Só imagens enviadas pelo próprio site: o formulário nunca carrega endereço de fora.
const capaValida = (v: unknown) => (typeof v === "string" && [urlPublica("formularios-capas/"), "/uploads/formularios-capas/"].some((inicio) => v.startsWith(inicio) && /^[\w-]+\.jpg$/.test(v.slice(inicio.length))) ? v : null);

const EM_BRANCO: Modelo = { titulo: "Formulário sem título", descricao: "", mensagemFinal: "", campos: [{ id: "pergunta-1", label: "Pergunta", tipo: "radio", obrigatorio: false, opcoes: ["Opção 1"] }] };

// Nasce fechado: só recebe respostas quando a coordenação abre.
export async function criarFormulario(modelo: string) {
  const user = await requireCoordenacao();
  let dados = EM_BRANCO;
  if (Object.hasOwn(MODELOS, modelo)) {
    const nucleos = await prisma.nucleo.findMany({ where: { OR: [{ ativo: true }, { id: user.nucleoId }] }, select: { id: true, nome: true }, orderBy: { nome: "asc" } });
    dados = montarModelo(modelo as ModeloId, nucleos.find((n) => n.id === user.nucleoId)!.nome, nucleos.map((n) => n.nome));
  }
  const novo = await prisma.formularioCustom.create({ data: { ...dados, campos: JSON.stringify(dados.campos), ativo: false, nucleoId: user.nucleoId } });
  revalidatePath("/gestao/formularios");
  redirect(`/gestao/formularios/${novo.id}`);
}

export async function copiarFormulario(formularioId: string) {
  const f = await doMeuNucleo(formularioId);
  const novo = await prisma.formularioCustom.create({
    data: {
      titulo: `Cópia de ${f.titulo}`, descricao: f.descricao, mensagemFinal: f.mensagemFinal, capaUrl: f.capaUrl, inscricao: f.inscricao, nucleoId: f.nucleoId, ativo: false,
      campos: JSON.stringify(lerCampos(f.campos).filter((c) => !c.removido)),
    },
  });
  revalidatePath("/gestao/formularios");
  redirect(`/gestao/formularios/${novo.id}`);
}

export async function salvarFormulario(formularioId: string, p: { titulo: string; descricao: string; mensagemFinal: string; inscricao?: string | null; capaUrl?: string | null; campos: Campo[] }): Promise<{ erro?: string }> {
  const f = await doMeuNucleo(formularioId);
  const titulo = String(p?.titulo ?? "").trim().slice(0, 300);
  if (!titulo) return { erro: "Dê um título ao formulário." };
  const campos = conferirCampos(p.campos);
  if (typeof campos === "string") return { erro: campos };
  const textos = { titulo, descricao: limparTexto(p.descricao, 10_000) || null, mensagemFinal: limparTexto(p.mensagemFinal, 2000) || null };
  const falta = f.ativo ? avisoDeLacuna({ ...textos, campos }) : null;
  if (falta) return { erro: `O formulário está aberto: ${falta}` };

  // Pergunta excluída que já tem respostas continua guardada, para nada se perder.
  const antigos = lerCampos(f.campos).filter((c) => c.tipo !== "secao" && !campos.some((n) => n.id === c.id));
  if (antigos.length) {
    const respostas = (await prisma.formularioResposta.findMany({ where: { formularioId: f.id }, select: { respostas: true } })).map((r) => JSON.parse(r.respostas) as Record<string, unknown>);
    for (const c of antigos) if (respostas.some((r) => !vazio(r[c.id]))) campos.push({ ...c, destinos: undefined, destinoPadrao: undefined, removido: true });
  }
  await prisma.formularioCustom.update({ where: { id: f.id }, data: { ...textos, ...(p.capaUrl === undefined ? {} : { capaUrl: capaValida(p.capaUrl) }), ...(p.inscricao === undefined ? {} : { inscricao: tipoDeInscricao(p.inscricao) }), campos: JSON.stringify(campos) } });
  atualizar(f.id);
  return {};
}

export async function alternarFormularioAtivo(formularioId: string): Promise<{ erro?: string }> {
  const f = await doMeuNucleo(formularioId);
  if (!f.ativo) {
    const falta = avisoDeLacuna({ ...f, campos: lerCampos(f.campos) });
    if (falta) return { erro: `Antes de abrir, ${falta}` };
  }
  await prisma.formularioCustom.update({ where: { id: f.id }, data: { ativo: !f.ativo } });
  atualizar(f.id);
  return {};
}

export async function apagarFormulario(formularioId: string) {
  const f = await doMeuNucleo(formularioId);
  const respostas = await prisma.formularioResposta.findMany({ where: { formularioId: f.id }, select: { id: true, respostas: true } });
  const noDrive = await prisma.$transaction(async (tx) => {
    const chaves = await tirarDoDrive(tx, f.nucleoId, respostas.map((r) => r.id));
    await tx.formularioResposta.deleteMany({ where: { formularioId: f.id } });
    await tx.formularioCustom.delete({ where: { id: f.id } });
    return chaves;
  }, { timeout: 20_000, maxWait: 20_000 });
  const anexos = [...new Set([...noDrive, ...respostas.flatMap((r) => anexosDe(r.respostas))])];
  if (anexos.length) await apagarObjetos(anexos).catch((e) => console.error("Formulários: anexos não apagados", e));
  revalidatePath("/gestao/formularios");
}

export async function apagarResposta(formularioId: string, respostaId: string) {
  const f = await doMeuNucleo(formularioId);
  const r = await prisma.formularioResposta.findFirst({ where: { id: String(respostaId), formularioId: f.id } });
  if (!r) return;
  const noDrive = await prisma.$transaction(async (tx) => {
    const chaves = await tirarDoDrive(tx, f.nucleoId, [r.id]);
    await tx.formularioResposta.delete({ where: { id: r.id } });
    return chaves;
  }, { timeout: 20_000, maxWait: 20_000 });
  const anexos = [...new Set([...noDrive, ...anexosDe(r.respostas)])];
  if (anexos.length) await apagarObjetos(anexos).catch((e) => console.error("Formulários: anexos não apagados", e));
  atualizar(f.id);
}

// Pública: qualquer pessoa com o link responde.
export async function responderFormulario(formularioId: string, respostas: Record<string, unknown>): Promise<{ erro?: string; erros?: Record<string, string> }> {
  if (typeof formularioId !== "string" || typeof respostas !== "object" || respostas === null) return { erro: "Pedido inválido." };
  try {
    const r = await guardarResposta(formularioId, respostas);
    if ("id" in r) after(() => arquivarSemFalhar([r.id]));
    else return { erros: r.erros, erro: "Confira as perguntas marcadas. Se não aparecer nenhuma, atualize a página: o formulário pode ter mudado." };
  } catch (e) {
    if (e instanceof ErroFormulario) return { erro: e.message };
    console.error("Formulário: envio", e);
    return { erro: "Não foi possível enviar agora. Suas respostas continuam aqui: tente de novo em instantes." };
  }
  return {};
}
