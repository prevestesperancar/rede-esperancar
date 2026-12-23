"use server";

import { revalidatePath, updateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { driveLigado } from "@/lib/drive-armazem";
import { ETIQUETA_AGENDA, dataDaFrequencia, diaValido, estadoDaJanela, noBrasil, periodoValido, periodosDoDia, semanaDe } from "@/lib/presenca";
import { textoAtual } from "@/lib/presenca-servidor";
import { enderecoPushValido } from "@/lib/push";

export type RespostaPresenca = { ok: boolean; mensagem: string };
const falha = (mensagem: string): RespostaPresenca => ({ ok: false, mensagem });

async function turmaDaCoordenacao(turmaId: string) {
  const u = (await auth())?.user;
  if (u?.role !== "COORDENACAO" || !u.nucleoId) return null;
  return prisma.turma.findFirst({ where: { id: String(turmaId), nucleoId: u.nucleoId }, include: { disciplinas: { select: { diaSemana: true, horaInicio: true, horaFim: true } } } });
}

function atualizar() {
  updateTag(ETIQUETA_AGENDA);
  revalidatePath("/gestao/presenca");
}

export async function ligarPresencaFoto(turmaId: string, ligar: boolean): Promise<RespostaPresenca> {
  const turma = await turmaDaCoordenacao(turmaId);
  if (!turma) return falha("Só a coordenação do núcleo pode fazer isso.");
  if (ligar) {
    if (!(await textoAtual())) return falha("Falta o texto de autorização aprovado pela rede.");
    if (!(await driveLigado())) return falha("O Drive está fora do ar. Tente de novo em instantes.");
    if (turma.arquivada) return falha("Esta turma está arquivada.");
    if (turma.disciplinas.length === 0 && !turma.horarios) return falha("Cadastre antes a grade ou o horário da turma.");
  }
  await prisma.turma.update({ where: { id: turma.id }, data: { presencaFoto: !!ligar } });
  atualizar();
  return { ok: true, mensagem: ligar ? `Presença com foto ligada em “${turma.nome}”.` : `Presença com foto desligada em “${turma.nome}”.` };
}

export async function marcarSemAula(turmaId: string, dia: string, semAula: boolean): Promise<RespostaPresenca> {
  const turma = await turmaDaCoordenacao(turmaId);
  if (!turma || !diaValido(dia)) return falha("Não foi possível mudar este dia.");
  if (semAula) await prisma.diaSemAula.createMany({ data: { turmaId: turma.id, dia }, skipDuplicates: true });
  else await prisma.diaSemAula.deleteMany({ where: { turmaId: turma.id, dia } });
  revalidatePath("/gestao/presenca");
  return { ok: true, mensagem: semAula ? "Dia sem aula: ninguém será avisado." : "O dia voltou a ter aula." };
}

export async function marcarPresencaManual(turmaId: string, estudanteId: string, dia: string, periodo: string, presente: boolean): Promise<RespostaPresenca> {
  const turma = await turmaDaCoordenacao(turmaId);
  if (!turma || !diaValido(dia) || !periodoValido(periodo) || dia > noBrasil().dia) return falha("Não foi possível marcar.");
  const matricula = await prisma.matricula.findFirst({ where: { turmaId: turma.id, estudanteId: String(estudanteId), status: "APROVADA" } });
  if (!matricula) return falha("Estudante não encontrado nesta turma.");
  const chave = { estudanteId: matricula.estudanteId, turmaId: turma.id, data: dataDaFrequencia(dia), periodo };
  await prisma.frequencia.upsert({ where: { estudanteId_turmaId_data_periodo: chave }, update: { presente: !!presente }, create: { ...chave, presente: !!presente } });
  revalidatePath("/gestao/presenca");
  revalidatePath("/gestao/frequencia");
  return { ok: true, mensagem: presente ? "Presença marcada." : "Falta marcada." };
}

// Só para quem não tem registro no período; nunca troca uma presença por falta.
export async function marcarFaltasRestantes(turmaId: string, dia: string, periodo: string): Promise<RespostaPresenca> {
  const turma = await turmaDaCoordenacao(turmaId);
  const agora = noBrasil();
  if (!turma || !diaValido(dia) || dia > agora.dia) return falha("Não foi possível marcar.");
  const p = periodosDoDia(semanaDe(dia), turma.disciplinas, turma.horarios).find((x) => x.id === periodo);
  if (!p) return falha("Não há aula neste período.");
  if (dia === agora.dia && estadoDaJanela(p, agora.minutos) !== "encerrada") return falha(`Espere a presença da ${p.nome} encerrar.`);
  if (await prisma.diaSemAula.findUnique({ where: { turmaId_dia: { turmaId: turma.id, dia } } })) return falha("Este dia está marcado como sem aula.");
  const data = dataDaFrequencia(dia);
  const alunos = await prisma.matricula.findMany({
    where: { turmaId: turma.id, status: "APROVADA", estudante: { arquivado: false, status: { notIn: ["DESISTENTE", "TRANSFERIDO"] } } },
    select: { estudanteId: true },
  });
  const { count } = await prisma.frequencia.createMany({ data: alunos.map((a) => ({ estudanteId: a.estudanteId, turmaId: turma.id, data, periodo: p.id, presente: false })), skipDuplicates: true });
  revalidatePath("/gestao/presenca");
  revalidatePath("/gestao/frequencia");
  return { ok: true, mensagem: count === 1 ? "1 falta marcada." : `${count} faltas marcadas.` };
}

export async function salvarTextoAutorizacao(texto: string): Promise<RespostaPresenca> {
  const u = (await auth())?.user;
  if (u?.role !== "ADMIN") return falha("Só o admin geral pode mudar este texto.");
  const limpo = String(texto).trim();
  if (limpo.length < 80) return falha("O texto está curto demais para uma autorização.");
  if (limpo.length > 20_000) return falha("O texto está longo demais.");
  if ((await textoAtual())?.texto === limpo) return falha("Este texto já está em uso.");
  await prisma.textoAutorizacao.create({ data: { texto: limpo, criadoPorId: u.id } });
  updateTag(ETIQUETA_AGENDA);
  revalidatePath("/admin/presenca");
  return { ok: true, mensagem: "Texto publicado." };
}

async function estudanteLogado() {
  const u = (await auth())?.user;
  if (u?.role !== "ESTUDANTE" || u.precisaTrocarSenha) return null;
  return prisma.estudante.findUnique({ where: { userId: u.id }, select: { id: true, userId: true } });
}

export async function autorizarFoto(textoId: string, aceitar: boolean): Promise<RespostaPresenca> {
  const e = await estudanteLogado();
  const texto = await textoAtual();
  if (!e || !texto) return falha("Entre de novo para continuar.");
  if (aceitar) {
    if (texto.id !== textoId) return falha("O texto mudou. Atualize a página e leia de novo.");
    const chave = { estudanteId: e.id, textoId: texto.id };
    await prisma.autorizacaoFoto.upsert({ where: { estudanteId_textoId: chave }, update: { aceitaEm: new Date(), revogadaEm: null }, create: chave });
  } else await prisma.autorizacaoFoto.updateMany({ where: { estudanteId: e.id, revogadaEm: null }, data: { revogadaEm: new Date() } });
  revalidatePath("/aluno");
  revalidatePath("/aluno/presenca");
  return { ok: true, mensagem: aceitar ? "Autorização registrada." : "Autorização retirada." };
}

export async function salvarAparelho(a: { endpoint: string; p256dh: string; auth: string }): Promise<RespostaPresenca> {
  const e = await estudanteLogado();
  if (!e || !enderecoPushValido(String(a?.endpoint)) || !/^[\w-]{80,100}$/.test(String(a.p256dh)) || !/^[\w-]{16,40}$/.test(String(a.auth))) return falha("Este aparelho não pôde ser ligado.");
  const dados = { p256dh: a.p256dh, auth: a.auth, userId: e.userId };
  await prisma.assinaturaPush.upsert({ where: { endpoint: a.endpoint }, update: dados, create: { endpoint: a.endpoint, ...dados } });
  const antigos = await prisma.assinaturaPush.findMany({ where: { userId: e.userId }, orderBy: { createdAt: "desc" }, skip: 5, select: { id: true } });
  if (antigos.length) await prisma.assinaturaPush.deleteMany({ where: { id: { in: antigos.map((x) => x.id) } } });
  return { ok: true, mensagem: "Avisos ligados neste aparelho." };
}
