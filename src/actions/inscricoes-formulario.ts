"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { auth } from "@/lib/auth";
import { arquivarSemFalhar } from "@/lib/drive-site";
import { emailConfigurado, emailSimples, enviarEmail } from "@/lib/email";
import { lerCamposSemFormato } from "@/lib/formularios";
import { lerRespostas } from "@/lib/formularios-servidor";
import { conferirCriterios, dadosDaPessoa, erroDoAviso, lerAviso, montarEmail, situacaoValida, type Aviso, type Criterio, type Situacao } from "@/lib/inscricoes";
import { ErroMatricula, desfazerMatricula, matricular, senhaTrancada } from "@/lib/matricular";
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
  // Quem deixa de estar aprovado sai também da turma.
  if (situacao !== "APROVADA") {
    const comMatricula = await prisma.formularioResposta.findMany({ where: { formularioId: formulario.id, id: { in: lista(ids, 5000) }, matriculaId: { not: null } } });
    for (const r of comMatricula) {
      await desfazerMatricula(r);
      await prisma.formularioResposta.update({ where: { id: r.id }, data: { matriculaId: null, matriculaNova: false } });
    }
  }
  revalidatePath("/gestao", "layout");
  return count;
}

// Aprova, cria o acesso ao portal e matricula na turma. Poucas pessoas por chamada, como no envio de e-mails.
export async function aprovarNaTurma(formularioId: string, ids: string[], turmaId: string): Promise<{ matriculados: number; falhas: string[] }> {
  const { formulario, userId } = await daMinhaCoordenacao(formularioId);
  if (formulario.inscricao !== "ESTUDANTES") throw new Error("Este formulário não é de estudantes.");
  const turma = await prisma.turma.findFirst({ where: { id: String(turmaId), nucleoId: formulario.nucleoId, arquivada: false }, select: { id: true } });
  if (!turma) throw new Error("Turma não encontrada neste núcleo.");
  const campos = lerCamposSemFormato(formulario.campos);
  const inscritos = await prisma.formularioResposta.findMany({ where: { formularioId: formulario.id, id: { in: lista(ids, 10) } }, orderBy: { createdAt: "asc" } });
  const passwordHash = await senhaTrancada();
  let matriculados = 0;
  const aprovadas: string[] = [];
  const falhas: string[] = [];
  for (const r of inscritos) {
    const respostas = lerRespostas(r.respostas);
    try {
      const m = await matricular({ campos, respostas, turmaId: turma.id, nucleoId: formulario.nucleoId, passwordHash });
      const mesma = m.matriculaId === r.matriculaId;
      if (!mesma) await desfazerMatricula(r); // trocou de turma
      await prisma.formularioResposta.update({ where: { id: r.id }, data: { situacao: "APROVADA", decididaEm: new Date(), decididaPorId: userId, matriculaId: m.matriculaId, matriculaNova: mesma ? r.matriculaNova || m.nova : m.nova } });
      matriculados++;
      aprovadas.push(r.id);
    } catch (e) {
      if (!(e instanceof ErroMatricula)) console.error("Inscrições: matrícula", (e as { code?: string }).code ?? (e as Error).name);
      falhas.push(`${dadosDaPessoa(campos, respostas).nome} (${e instanceof ErroMatricula ? e.message : "erro inesperado, tente de novo"})`);
    }
  }
  revalidatePath("/gestao", "layout");
  // Os documentos da inscrição vão para a pasta do estudante no Drive.
  if (aprovadas.length) after(() => arquivarSemFalhar(aprovadas));
  return { matriculados, falhas };
}

export async function salvarCriterios(formularioId: string, criterios: Criterio[]) {
  const { formulario } = await daMinhaCoordenacao(formularioId);
  await prisma.formularioCustom.update({ where: { id: formulario.id }, data: { criterios: conferirCriterios(criterios, lerCamposSemFormato(formulario.campos)) } });
  revalidatePath("/gestao/inscricoes");
}

// Poucas pessoas por chamada: o navegador chama de novo até acabar, sem estourar o tempo do servidor.
export async function avisarAprovados(formularioId: string, ids: string[], bruto: Aviso, reenviar: boolean): Promise<{ erro?: string; enviados: number; falhas: string[] }> {
  const { formulario } = await daMinhaCoordenacao(formularioId);
  const aviso = lerAviso(bruto);
  const erro = erroDoAviso(aviso) ?? (emailConfigurado() ? null : "O envio de e-mail não está configurado.");
  if (erro) return { erro, enviados: 0, falhas: [] };
  await prisma.formularioCustom.update({ where: { id: formulario.id }, data: { aviso } });
  const campos = lerCamposSemFormato(formulario.campos);
  const respostas = await prisma.formularioResposta.findMany({ where: { formularioId: formulario.id, id: { in: lista(ids, 5) }, situacao: "APROVADA", ...(reenviar ? {} : { avisadaEm: null }) } });
  const matriculas = await prisma.matricula.findMany({ where: { id: { in: respostas.flatMap((r) => r.matriculaId ?? []) }, status: "APROVADA" }, select: { id: true, turma: { select: { nome: true, periodo: true } } } });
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
      await enviarEmail({ para: pessoa.email, ...montarEmail(aviso, { nome: pessoa.nome, nucleo: formulario.nucleo.nome, turma: matriculas.find((m) => m.id === r.matriculaId)?.turma }) });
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
