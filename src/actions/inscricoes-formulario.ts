"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { emailConfigurado, emailSimples, enviarEmail } from "@/lib/email";
import { lerCampos } from "@/lib/formularios";
import { lerRespostas } from "@/lib/formularios-servidor";
import { conferirCriterios, dadosDaPessoa, erroDoAviso, lerAviso, montarEmail, situacaoValida, type Aviso, type Criterio, type Situacao } from "@/lib/inscricoes";
import { prisma } from "@/lib/prisma";

async function daMinhaCoordenacao(formularioId: string) {
  const u = (await auth())?.user;
  if (!u?.nucleoId || !["COORDENACAO", "ADMIN"].includes(u.role)) throw new Error("Não autorizado.");
  const formulario = await prisma.formularioCustom.findFirst({ where: { id: String(formularioId), nucleoId: u.nucleoId, inscricao: { not: null } }, include: { nucleo: { select: { nome: true } } } });
  if (!formulario) throw new Error("Formulário não encontrado neste núcleo.");
  return { formulario, userId: u.id };
}
const lista = (ids: unknown, max: number) => (Array.isArray(ids) ? ids.filter((i): i is string => typeof i === "string").slice(0, max) : []);

export async function decidirInscricoes(formularioId: string, ids: string[], situacao: Situacao) {
  const { formulario, userId } = await daMinhaCoordenacao(formularioId);
  if (!situacaoValida(situacao)) throw new Error("Situação inválida.");
  const pendente = situacao === "PENDENTE";
  const { count } = await prisma.formularioResposta.updateMany({
    where: { formularioId: formulario.id, id: { in: lista(ids, 5000) } },
    data: { situacao, decididaEm: pendente ? null : new Date(), decididaPorId: pendente ? null : userId },
  });
  revalidatePath("/gestao", "layout");
  return count;
}

export async function salvarCriterios(formularioId: string, criterios: Criterio[]) {
  const { formulario } = await daMinhaCoordenacao(formularioId);
  await prisma.formularioCustom.update({ where: { id: formulario.id }, data: { criterios: conferirCriterios(criterios, lerCampos(formulario.campos)) } });
  revalidatePath("/gestao/inscricoes");
}

// Poucas pessoas por chamada: o navegador chama de novo até acabar, sem estourar o tempo do servidor.
export async function avisarAprovados(formularioId: string, ids: string[], bruto: Aviso, reenviar: boolean): Promise<{ erro?: string; enviados: number; falhas: string[] }> {
  const { formulario } = await daMinhaCoordenacao(formularioId);
  const aviso = lerAviso(bruto);
  const erro = erroDoAviso(aviso) ?? (emailConfigurado() ? null : "O envio de e-mail não está configurado.");
  if (erro) return { erro, enviados: 0, falhas: [] };
  await prisma.formularioCustom.update({ where: { id: formulario.id }, data: { aviso } });
  const campos = lerCampos(formulario.campos);
  const respostas = await prisma.formularioResposta.findMany({ where: { formularioId: formulario.id, id: { in: lista(ids, 5) }, situacao: "APROVADA", ...(reenviar ? {} : { avisadaEm: null }) } });
  let enviados = 0;
  const falhas: string[] = [];
  for (const r of respostas) {
    const pessoa = dadosDaPessoa(campos, lerRespostas(r.respostas));
    if (!emailSimples(pessoa.email)) {
      falhas.push(`${pessoa.nome} (e-mail inválido ou em branco)`);
      continue;
    }
    // Reserva antes de enviar: dois cliques ou duas pessoas ao mesmo tempo não mandam em dobro.
    const { count } = await prisma.formularioResposta.updateMany({ where: { id: r.id, situacao: "APROVADA", avisadaEm: r.avisadaEm }, data: { avisadaEm: new Date() } });
    if (count === 0) continue;
    try {
      await enviarEmail({ para: pessoa.email, ...montarEmail(aviso, { nome: pessoa.nome, nucleo: formulario.nucleo.nome }) });
      enviados++;
    } catch (e) {
      console.error("Inscrições: aviso não enviado", (e as { responseCode?: number }).responseCode ?? (e as Error).name);
      await prisma.formularioResposta.update({ where: { id: r.id }, data: { avisadaEm: r.avisadaEm } });
      falhas.push(pessoa.nome);
    }
  }
  revalidatePath("/gestao/inscricoes");
  return { enviados, falhas };
}
