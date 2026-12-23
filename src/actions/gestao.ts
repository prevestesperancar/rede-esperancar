"use server";

import { DIAS_GRADE, erroNaFaixa, erroNosHorarios, horaValida, lerHorarios, textoDosHorarios } from "@/lib/horario-turma";
import { conflitosDe, emHora, emMinutos } from "@/lib/conflitos-grade";
import { DIAS_MONITORIA, diaPadrao } from "@/lib/dias";
import { PAPEIS_DE_MONITORIA } from "@/lib/monitor";
import { revalidatePath, updateTag } from "next/cache";
import { ETIQUETA_AGENDA, periodoValido } from "@/lib/presenca";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { salvarArquivo, ArquivoInvalidoError } from "@/lib/upload";
import { parseCsv, parseDataBr } from "@/lib/csv";
import { validarSenhaForte } from "@/lib/senha";
import { corrigirComLingua } from "@/lib/simulado";
import { getEstatisticasSimuladoPorSecoes } from "@/lib/queries/gestao";
import { proximoCodigoEstudante } from "@/lib/codigo-estudante";
import { conferirPastaDrive, enderecoPastaDrive } from "@/lib/pasta-drive";
import { pedagogicoTemArea } from "@/lib/acesso-pedagogico";
import { PAPEL_PEDAGOGICO, TODAS_AREAS, areasValidas, type AreaPedagogica } from "@/lib/pedagogico";
import { ERRO_PASTA, errosDosLinks } from "@/lib/primeiro-acesso";
import {
  classificarSituacaoEscolar,
  classificarProvas,
  classificarRendaFamiliar,
  classificarSimNao,
  classificarSexoGenero,
  classificarRacaCor,
} from "@/lib/estudante-opcoes";

const GESTAO_ROLES = ["PROFESSOR", "COORDENACAO", "ADMIN"];
const COORDENACAO_ROLES = ["COORDENACAO", "ADMIN"];

async function requireGestao(area?: AreaPedagogica) {
  const session = await auth();
  if (area && session?.user && (await pedagogicoTemArea(session.user, area))) return session.user;
  if (!session?.user || !GESTAO_ROLES.includes(session.user.role)) {
    throw new Error("Não autorizado.");
  }
  return session.user;
}

type UsuarioSessao = { id: string; role: string; nucleoId: string | null };

// O apoio pedagógico só apaga o que ele mesmo criou.
function exigirAutoria(user: UsuarioSessao, criadoPorId: string | null) {
  if (user.role === PAPEL_PEDAGOGICO && criadoPorId !== user.id) {
    throw new Error("Você só pode apagar o que você criou.");
  }
}

async function exigirTurmaDoNucleo(user: UsuarioSessao, turmaId: string) {
  if (user.role === "ADMIN") return;
  const turma = await prisma.turma.findUnique({ where: { id: turmaId }, select: { nucleoId: true } });
  if (!turma || turma.nucleoId !== user.nucleoId) throw new Error("Turma não encontrada neste núcleo.");
}

async function exigirSimuladoDoNucleo(user: UsuarioSessao, simuladoId: string) {
  if (user.role === "ADMIN") return;
  const simulado = await prisma.simulado.findUnique({ where: { id: simuladoId }, select: { nucleoId: true } });
  if (!simulado || simulado.nucleoId !== user.nucleoId) throw new Error("Simulado não encontrado neste núcleo.");
}

// Contagem regressiva das provas: só o admin geral.
async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    throw new Error("Não autorizado.");
  }
  return session.user;
}

async function requireCoordenacao(area?: AreaPedagogica) {
  const session = await auth();
  if (area && session?.user && (await pedagogicoTemArea(session.user, area))) return session.user;
  if (!session?.user || !COORDENACAO_ROLES.includes(session.user.role)) {
    throw new Error("Não autorizado.");
  }
  return session.user;
}

const ACESSO_ESTUDANTE_ROLES = ["COORDENACAO", "APOIO_PSICOSSOCIAL", "ADMIN"];

async function requireAcessoEstudante() {
  const session = await auth();
  if (!session?.user || !ACESSO_ESTUDANTE_ROLES.includes(session.user.role)) {
    throw new Error("Não autorizado.");
  }
  return session.user;
}

export async function atualizarEmailEstudante(
  _prevState: string | undefined,
  formData: FormData
) {
  const user = await requireAcessoEstudante();

  const estudanteId = formData.get("estudanteId") as string;
  const email = formData.get("email") as string;

  if (!email) return "Preencha o e-mail.";

  const estudante = await prisma.estudante.findUnique({
    where: { id: estudanteId },
    include: { user: true },
  });
  if (!estudante || (user.role !== "ADMIN" && estudante.user.nucleoId !== user.nucleoId)) {
    return "Estudante não encontrado neste núcleo.";
  }

  if (email !== estudante.user.email) {
    const emailExistente = await prisma.user.findUnique({ where: { email } });
    if (emailExistente) return "Já existe um usuário com esse e-mail.";
  }

  await prisma.user.update({ where: { id: estudante.userId }, data: { email } });

  revalidatePath("/gestao/estudantes");
  return "E-mail atualizado!";
}

export async function atualizarEstudante(
  _prevState: string | undefined,
  formData: FormData
) {
  const gestor = await requireAcessoEstudante();

  const estudanteId = formData.get("estudanteId") as string;
  const nome = formData.get("nome") as string;
  const status = formData.get("status") as string;
  const telefone = formData.get("telefone") as string;
  const dataNascimento = formData.get("dataNascimento") as string;
  const sexoGenero = formData.get("sexoGenero") as string;
  const racaCor = formData.get("racaCor") as string;
  const bairro = formData.get("bairro") as string;
  const municipio = formData.get("municipio") as string;
  const situacaoEscolar = formData.get("situacaoEscolar") as string;
  const escola = formData.get("escola") as string;
  const escolaPublica = formData.get("escolaPublica") as string;
  const cotista = formData.get("cotista") as string;
  const jaFezEnem = formData.get("jaFezEnem") as string;
  const cursoDesejado = formData.get("cursoDesejado") as string;
  const universidadeDesejada = formData.get("universidadeDesejada") as string;
  const provasQueVaiFazer = formData.get("provasQueVaiFazer") as string;
  const rendaFamiliar = formData.get("rendaFamiliar") as string;
  const pessoasEmCasa = formData.get("pessoasEmCasa") as string;
  const trabalha = formData.get("trabalha") as string;
  const motivacao = formData.get("motivacao") as string;
  const ultimoContatoObs = formData.get("ultimoContatoObs") as string;
  const observacoesInternas = formData.get("observacoesInternas") as string;
  const bolsista = formData.get("bolsista") as string;

  if (!estudanteId) return "Estudante não encontrado.";
  if (!nome) return "O nome não pode ficar em branco.";

  const boolOrNull = (v: string) => (v === "" ? undefined : v === "sim");

  const estudante = await prisma.estudante.findUnique({
    where: { id: estudanteId },
    include: { user: true },
  });
  if (!estudante) return "Estudante não encontrado.";
  if (gestor.role !== "ADMIN" && estudante.user.nucleoId !== gestor.nucleoId) {
    return "Estudante não encontrado neste núcleo.";
  }

  await prisma.user.update({
    where: { id: estudante.userId },
    data: { nome, telefone: telefone || null },
  });

  await prisma.estudante.update({
    where: { id: estudanteId },
    data: {
      status: status as
        | "EM_AVALIACAO"
        | "PRESENTE"
        | "FALTANTE"
        | "DESISTENTE",
      dataNascimento: dataNascimento ? new Date(dataNascimento) : undefined,
      sexoGenero,
      racaCor,
      bairro,
      municipio,
      situacaoEscolar,
      escola,
      escolaPublica: boolOrNull(escolaPublica),
      cotista: boolOrNull(cotista),
      jaFezEnem: boolOrNull(jaFezEnem),
      cursoDesejado,
      universidadeDesejada,
      provasQueVaiFazer,
      rendaFamiliar,
      pessoasEmCasa: pessoasEmCasa ? Number(pessoasEmCasa) : undefined,
      trabalha: boolOrNull(trabalha),
      motivacao,
      ultimoContatoObs,
      ultimoContato: ultimoContatoObs ? new Date() : undefined,
      observacoesInternas,
      bolsista: boolOrNull(bolsista),
    },
  });

  revalidatePath("/gestao/estudantes");
  return "Dados atualizados!";
}

export async function atualizarStatusEstudante(
  _prevState: string | undefined,
  formData: FormData
) {
  const gestor = await requireAcessoEstudante();

  const estudanteId = formData.get("estudanteId") as string;
  const status = formData.get("status") as string;
  const ultimoContatoObs = formData.get("ultimoContatoObs") as string;

  if (!estudanteId) return "Estudante não encontrado.";

  const estudante = await prisma.estudante.findUnique({
    where: { id: estudanteId },
    include: { user: true },
  });
  if (!estudante) return "Estudante não encontrado.";
  if (gestor.role !== "ADMIN" && estudante.user.nucleoId !== gestor.nucleoId) {
    return "Estudante não encontrado neste núcleo.";
  }

  await prisma.estudante.update({
    where: { id: estudanteId },
    data: {
      status: status as "EM_AVALIACAO" | "PRESENTE" | "FALTANTE" | "DESISTENTE",
      ...(ultimoContatoObs
        ? { ultimoContatoObs, ultimoContato: new Date() }
        : {}),
    },
  });

  revalidatePath("/gestao/estudantes");
  revalidatePath(`/gestao/estudantes/${estudanteId}`);
  return "Status atualizado!";
}

export async function aprovarMatricula(matriculaId: string) {
  const user = await requireCoordenacao();

  const matricula = await prisma.matricula.findUnique({
    where: { id: matriculaId },
    include: { turma: true },
  });
  if (!matricula || matricula.turma.nucleoId !== user.nucleoId) {
    throw new Error("Matrícula não encontrada neste núcleo.");
  }

  await prisma.matricula.update({
    where: { id: matriculaId },
    data: { status: "APROVADA" },
  });

  revalidatePath("/gestao");
  revalidatePath("/gestao/inscricoes");
  revalidatePath("/gestao/estudantes");
  revalidatePath("/gestao/turmas");
}

export async function recusarMatricula(matriculaId: string) {
  const user = await requireCoordenacao();

  const matricula = await prisma.matricula.findUnique({
    where: { id: matriculaId },
    include: { turma: true },
  });
  if (!matricula || matricula.turma.nucleoId !== user.nucleoId) {
    throw new Error("Matrícula não encontrada neste núcleo.");
  }

  await prisma.matricula.update({
    where: { id: matriculaId },
    data: { status: "RECUSADA" },
  });

  revalidatePath("/gestao");
  revalidatePath("/gestao/inscricoes");
}

export async function criarAviso(_prevState: string | undefined, formData: FormData) {
  const user = await requireGestao("avisos");

  const titulo = formData.get("titulo") as string;
  const corpo = formData.get("corpo") as string;
  const turmaId = formData.get("turmaId") as string;

  if (!titulo || !corpo) return "Preencha título e mensagem.";

  const corpoFinal = user.role === "PROFESSOR" ? `${corpo}\n\n— Prof. ${user.name}` : corpo;

  await prisma.aviso.create({
    data: {
      titulo,
      corpo: corpoFinal,
      nucleoId: user.nucleoId,
      criadoPorId: user.id,
      turmaId: turmaId || null,
    },
  });

  revalidatePath("/gestao");
  revalidatePath("/gestao/avisos");
  return undefined;
}

// Lê a escolha de turmas do formulário e confere se são mesmo do núcleo.
async function turmasDoMaterial(nucleoId: string | null, formData: FormData) {
  if (formData.get("todasTurmas") === "sim") return { todasTurmas: true, ids: [] as string[] };
  const pedidas = [...new Set(formData.getAll("turmaIds").map(String))];
  if (pedidas.length === 0) return "Escolha pelo menos uma turma.";
  const turmas = await prisma.turma.findMany({ where: { id: { in: pedidas }, nucleoId: nucleoId ?? "" }, select: { id: true } });
  if (turmas.length !== pedidas.length) return "Turma não encontrada neste núcleo.";
  return { todasTurmas: false, ids: pedidas };
}

export async function criarMaterial(_prevState: string | undefined, formData: FormData) {
  const user = await requireGestao("materiais");

  const titulo = formData.get("titulo") as string;
  const descricao = formData.get("descricao") as string;
  const arquivo = formData.get("arquivo") as File | null;
  const linkVideo = formData.get("linkVideo") as string;
  const publico = formData.get("publico") === "on";
  const disciplinaId = formData.get("disciplinaId") as string;
  const aula = formData.get("aula") as string;
  const tipo = (formData.get("tipo") as string) || "OUTRO";

  if (!titulo || ((!arquivo || arquivo.size === 0) && !linkVideo)) {
    return "Preencha o título e selecione um arquivo ou cole o link do vídeo.";
  }
  const destino = await turmasDoMaterial(user.nucleoId, formData);
  if (typeof destino === "string") return destino;

  let arquivoUrl: string | null = null;
  if (arquivo && arquivo.size > 0) {
    try {
      arquivoUrl = await salvarArquivo(arquivo, "materiais", "documento");
    } catch (error) {
      if (error instanceof ArquivoInvalidoError) return error.message;
      throw error;
    }
  }
  arquivoUrl = arquivoUrl ?? linkVideo;
  if (!arquivoUrl) return "Não foi possível enviar o material.";

  await prisma.material.create({
    data: {
      titulo,
      descricao,
      arquivoUrl,
      publico,
      tipo,
      aula: aula || null,
      disciplinaId: disciplinaId || null,
      nucleoId: user.nucleoId,
      criadoPorId: user.id,
      todasTurmas: destino.todasTurmas,
      turmas: { connect: destino.ids.map((id) => ({ id })) },
    },
  });

  revalidatePath("/gestao/materiais");
  revalidatePath("/");
  return undefined;
}

export async function atualizarTurmasDoMaterial(_prevState: string | undefined, formData: FormData) {
  const user = await requireGestao("materiais");
  const material = await prisma.material.findUnique({ where: { id: String(formData.get("materialId")) } });
  if (!material || material.nucleoId !== user.nucleoId) return "Material não encontrado neste núcleo.";
  exigirAutoria(user, material.criadoPorId);

  const destino = await turmasDoMaterial(user.nucleoId, formData);
  if (typeof destino === "string") return destino;
  await prisma.material.update({
    where: { id: material.id },
    data: { todasTurmas: destino.todasTurmas, turmas: { set: destino.ids.map((id) => ({ id })) } },
  });

  revalidatePath("/gestao/materiais");
  revalidatePath("/aluno/materiais");
  return "Turmas atualizadas!";
}

export async function apagarMaterial(materialId: string) {
  const user = await requireGestao("materiais");
  const material = await prisma.material.findUnique({ where: { id: materialId } });
  if (!material || material.nucleoId !== user.nucleoId) {
    throw new Error("Material não encontrado neste núcleo.");
  }
  exigirAutoria(user, material.criadoPorId);
  await prisma.material.delete({ where: { id: materialId } });
  revalidatePath("/gestao/materiais");
  revalidatePath("/");
}

export async function criarEvento(_prevState: string | undefined, formData: FormData) {
  const user = await requireGestao("eventos");

  const titulo = formData.get("titulo") as string;
  const data = formData.get("data") as string;
  const local = formData.get("local") as string;
  const publico = formData.get("publico") === "on";

  if (!titulo || !data) return "Preencha título e data.";

  await prisma.evento.create({
    data: { titulo, data: new Date(data), local, publico, nucleoId: user.nucleoId, criadoPorId: user.id },
  });

  revalidatePath("/gestao/eventos");
  revalidatePath("/");
  return undefined;
}

export async function apagarEvento(eventoId: string) {
  const user = await requireGestao("eventos");
  const evento = await prisma.evento.findUnique({ where: { id: eventoId } });
  if (!evento || evento.nucleoId !== user.nucleoId) {
    throw new Error("Evento não encontrado neste núcleo.");
  }
  exigirAutoria(user, evento.criadoPorId);
  await prisma.evento.delete({ where: { id: eventoId } });
  revalidatePath("/gestao/eventos");
  revalidatePath("/");
}

export async function criarProva(_prevState: string | undefined, formData: FormData) {
  await requireAdmin();

  const nome = formData.get("nome") as string;
  const data = formData.get("data") as string;

  if (!nome || !data) return "Preencha nome e data da prova.";

  // Prova global (nucleoId nulo): aparece para todos os núcleos.
  await prisma.prova.create({
    data: { nome, data: new Date(data), nucleoId: null },
  });

  revalidatePath("/gestao");
  revalidatePath("/admin/conteudo");
  revalidatePath("/aluno");
  return undefined;
}

export async function apagarProva(provaId: string) {
  await requireAdmin();
  await prisma.prova.delete({ where: { id: provaId } });
  revalidatePath("/gestao");
  revalidatePath("/admin/conteudo");
  revalidatePath("/aluno");
}

// Professor cuida das próprias monitorias; os outros papéis escolhem o responsável no formulário.
// Devolve undefined quando o formulário não trouxe a escolha, para não mexer no que já estava.
async function responsavelDaMonitoria(user: UsuarioSessao, formData: FormData) {
  if (user.role === "PROFESSOR") return { id: user.id };
  const valor = formData.get("responsavelId");
  if (valor === null) return { id: undefined };
  if (valor === "") return { id: null };
  const pessoa = await prisma.user.findFirst({
    where: { id: String(valor), nucleoId: user.nucleoId ?? "", role: { in: [...PAPEIS_DE_MONITORIA] } },
    select: { id: true },
  });
  return pessoa ?? "Responsável não encontrado neste núcleo.";
}

export async function criarMonitoria(_prevState: string | undefined, formData: FormData) {
  const user = await requireGestao("monitorias");

  const escopo = formData.get("escopo") as string;
  const turmaId = formData.get("turmaId") as string;
  const diaSemana = formData.get("diaSemana") as string;
  const horaInicio = formData.get("horaInicio") as string;
  const horaFim = formData.get("horaFim") as string;
  const materiais = formData.get("materiais") as string;
  const link = formData.get("link") as string;
  const disciplinaId = formData.get("disciplinaId") as string;

  const erroFaixa = erroNaFaixa(diaSemana, horaInicio, horaFim, DIAS_MONITORIA);
  if (erroFaixa) return erroFaixa;
  if (escopo === "turma" && !turmaId) return "Escolha a turma.";
  const responsavel = await responsavelDaMonitoria(user, formData);
  if (typeof responsavel === "string") return responsavel;

  await prisma.monitoria.create({
    data: {
      nucleoId: user.nucleoId!,
      criadoPorId: user.id,
      global: escopo === "todos",
      turmaId: escopo === "turma" ? turmaId : null,
      professorId: responsavel.id ?? null,
      disciplinaId: disciplinaId || null,
      diaSemana,
      horaInicio,
      horaFim,
      materiais,
      link,
    },
  });

  revalidatePath("/gestao/monitorias");
  revalidatePath("/gestao");
  revalidatePath("/aluno/monitorias");
  return undefined;
}

export async function apagarMonitoria(monitoriaId: string) {
  const user = await requireGestao("monitorias");
  const monitoria = await prisma.monitoria.findUnique({ where: { id: monitoriaId } });
  if (!monitoria || monitoria.nucleoId !== user.nucleoId) {
    throw new Error("Monitoria não encontrada neste núcleo.");
  }
  if (user.role === "PROFESSOR" && monitoria.professorId !== user.id) {
    throw new Error("Você só pode excluir monitorias vinculadas a você.");
  }
  exigirAutoria(user, monitoria.criadoPorId);
  await prisma.monitoria.delete({ where: { id: monitoriaId } });
  revalidatePath("/gestao/monitorias");
  revalidatePath("/gestao");
  revalidatePath("/aluno/monitorias");
}

export async function editarMonitoria(_prevState: string | undefined, formData: FormData) {
  const user = await requireGestao("monitorias");

  const monitoriaId = formData.get("monitoriaId") as string;
  const diaSemana = formData.get("diaSemana") as string;
  const horaInicio = formData.get("horaInicio") as string;
  const horaFim = formData.get("horaFim") as string;
  const materiais = formData.get("materiais") as string;
  const link = formData.get("link") as string;
  const disciplinaId = formData.get("disciplinaId") as string;

  const monitoria = await prisma.monitoria.findUnique({ where: { id: monitoriaId } });
  if (!monitoria || monitoria.nucleoId !== user.nucleoId) return "Monitoria não encontrada neste núcleo.";
  if (user.role === "PROFESSOR" && monitoria.professorId !== user.id) {
    return "Você só pode editar monitorias vinculadas a você.";
  }
  const erroFaixa = erroNaFaixa(diaSemana, horaInicio, horaFim, DIAS_MONITORIA);
  if (erroFaixa) return erroFaixa;
  const responsavel = await responsavelDaMonitoria(user, formData);
  if (typeof responsavel === "string") return responsavel;

  await prisma.monitoria.update({
    where: { id: monitoriaId },
    data: { diaSemana, horaInicio, horaFim, materiais, link, disciplinaId: disciplinaId || null, professorId: responsavel.id },
  });

  revalidatePath("/gestao/monitorias");
  revalidatePath("/gestao");
  revalidatePath("/aluno/monitorias");
  return "Monitoria remarcada!";
}

export async function criarDisciplinaGrade(
  _prevState: string | undefined,
  formData: FormData
) {
  const user = await requireCoordenacao("turmas");

  const turmaId = formData.get("turmaId") as string;
  const disciplinaNome = formData.get("disciplinaNome") as string;
  const professorId = formData.get("professorId") as string;
  const diaSemana = formData.get("diaSemana") as string;
  const horaInicio = formData.get("horaInicio") as string;
  const horaFim = formData.get("horaFim") as string;

  if (!turmaId || !disciplinaNome || !professorId || !diaSemana || !horaInicio || !horaFim) {
    return "Preencha todos os campos da grade.";
  }
  const erroFaixa = erroNaFaixa(diaSemana, horaInicio, horaFim, DIAS_GRADE);
  if (erroFaixa) return erroFaixa;

  await exigirTurmaDoNucleo(user, turmaId);

  const disciplina = await prisma.disciplina.upsert({
    where: { nome: disciplinaNome },
    update: {},
    create: { nome: disciplinaNome },
  });

  await prisma.turmaDisciplina.create({
    data: {
      turmaId,
      disciplinaId: disciplina.id,
      professorId,
      diaSemana,
      horaInicio,
      horaFim,
    },
  });

  updateTag(ETIQUETA_AGENDA);
  revalidatePath("/gestao/turmas");
  revalidatePath("/aluno");
  return undefined;
}

type PedidoDeMudanca = {
  id: string;
  de: { diaSemana: string; horaInicio: string };
  diaSemana: string;
  horaInicio: string;
  confirmar: boolean;
};
type RespostaMudanca = { ok: boolean; mensagem: string; conflitos: string[] };

const recusarMudanca = (mensagem: string, conflitos: string[] = []): RespostaMudanca => ({ ok: false, mensagem, conflitos });
const JA_MUDOU = "Outra pessoa mudou este horário agora há pouco. Atualize a página e tente de novo.";

// Confere o pedido e calcula o novo término, mantendo a duração.
function novaFaixa(atual: { diaSemana: string; horaInicio: string; horaFim: string }, dados: PedidoDeMudanca, diasValidos: string[]) {
  if (diaPadrao(atual.diaSemana) !== diaPadrao(String(dados.de?.diaSemana)) || atual.horaInicio !== dados.de?.horaInicio) return JA_MUDOU;
  const diaSemana = String(dados.diaSemana);
  const horaInicio = String(dados.horaInicio);
  if (!diasValidos.includes(diaSemana) && diaSemana !== diaPadrao(atual.diaSemana)) return "Dia inválido.";
  if (!horaValida(horaInicio)) return "Preencha o horário de início.";
  const termino = emMinutos(horaInicio) + emMinutos(atual.horaFim) - emMinutos(atual.horaInicio);
  if (termino >= 24 * 60) return "Terminaria depois da meia-noite.";
  return { diaSemana, horaInicio, horaFim: emHora(termino) };
}

// Tudo o que ocupa a turma ou a pessoa responsável.
async function conflitosNaAgenda(
  item: { id: string; turmaId: string | null; professorId: string | null; diaSemana: string; horaInicio: string; horaFim: string },
  pessoa: string | null
) {
  const { turmaId, professorId } = item;
  const [aulas, monitorias] = await Promise.all([
    prisma.turmaDisciplina.findMany({
      where: { OR: [...(turmaId ? [{ turmaId }] : []), ...(professorId ? [{ professorId, turma: { arquivada: false } }] : [])] },
      include: { turma: { select: { nome: true } }, disciplina: { select: { nome: true } } },
    }),
    prisma.monitoria.findMany({
      where: { OR: [...(turmaId ? [{ turmaId }] : []), ...(professorId ? [{ professorId }] : [])] },
      include: { disciplina: { select: { nome: true } } },
    }),
  ]);
  return conflitosDe(
    item,
    pessoa,
    aulas.map((a) => ({ ...a, turma: a.turma.nome, disciplina: a.disciplina.nome })),
    monitorias.map((m) => ({ ...m, disciplina: m.disciplina?.nome ?? null }))
  );
}

// Muda uma aula de dia/horário. Sem `confirmar`, só confere os conflitos e não grava nada.
export async function moverAula(dados: PedidoDeMudanca): Promise<RespostaMudanca> {
  const user = await requireCoordenacao("turmas");
  const aula = await prisma.turmaDisciplina.findUnique({
    where: { id: String(dados.id) },
    include: { turma: true, disciplina: true, professor: { select: { nome: true } } },
  });
  if (!aula || (user.role !== "ADMIN" && aula.turma.nucleoId !== user.nucleoId)) return recusarMudanca("Aula não encontrada neste núcleo.");

  const faixa = novaFaixa(aula, dados, DIAS_GRADE);
  if (typeof faixa === "string") return recusarMudanca(faixa);
  const conflitos = await conflitosNaAgenda({ id: aula.id, turmaId: aula.turmaId, professorId: aula.professorId, ...faixa }, aula.professor.nome);
  if (conflitos.length > 0) return recusarMudanca("Não dá para mudar para este horário:", conflitos);
  if (dados.confirmar !== true) return { ok: true, mensagem: "Sem conflitos.", conflitos: [] };

  const { count } = await prisma.turmaDisciplina.updateMany({
    where: { id: aula.id, diaSemana: aula.diaSemana, horaInicio: aula.horaInicio },
    data: faixa,
  });
  if (count === 0) return recusarMudanca(JA_MUDOU);

  updateTag(ETIQUETA_AGENDA);
  revalidatePath("/gestao/turmas");
  revalidatePath("/gestao");
  revalidatePath("/aluno");
  revalidatePath("/aluno/turma");
  return { ok: true, mensagem: `Pronto! ${aula.disciplina.nome} agora é ${faixa.diaSemana}, das ${faixa.horaInicio} às ${faixa.horaFim}.`, conflitos: [] };
}

export async function moverMonitoria(dados: PedidoDeMudanca): Promise<RespostaMudanca> {
  const user = await requireGestao("monitorias");
  const monitoria = await prisma.monitoria.findUnique({
    where: { id: String(dados.id) },
    include: { disciplina: { select: { nome: true } }, professor: { select: { nome: true } } },
  });
  if (!monitoria || monitoria.nucleoId !== user.nucleoId) return recusarMudanca("Monitoria não encontrada neste núcleo.");
  if (user.role === "PROFESSOR" && monitoria.professorId !== user.id) return recusarMudanca("Você só pode mudar monitorias vinculadas a você.");

  const faixa = novaFaixa(monitoria, dados, DIAS_MONITORIA);
  if (typeof faixa === "string") return recusarMudanca(faixa);
  const { id, turmaId, professorId } = monitoria;
  const conflitos = await conflitosNaAgenda({ id, turmaId, professorId, ...faixa }, monitoria.professor?.nome ?? null);
  if (conflitos.length > 0) return recusarMudanca("Não dá para mudar para este horário:", conflitos);
  if (dados.confirmar !== true) {
    const mensagem = professorId
      ? "Sem conflitos."
      : `${turmaId ? "Sem conflitos na turma. " : ""}Esta monitoria não tem responsável definido, então não dá para conferir a agenda da pessoa.`;
    return { ok: true, mensagem, conflitos: [] };
  }

  const { count } = await prisma.monitoria.updateMany({
    where: { id, diaSemana: monitoria.diaSemana, horaInicio: monitoria.horaInicio },
    data: faixa,
  });
  if (count === 0) return recusarMudanca(JA_MUDOU);

  revalidatePath("/gestao/monitorias");
  revalidatePath("/gestao");
  revalidatePath("/aluno/monitorias");
  const nome = monitoria.disciplina ? `A monitoria de ${monitoria.disciplina.nome}` : "A monitoria";
  return { ok: true, mensagem: `Pronto! ${nome} agora é ${faixa.diaSemana}, das ${faixa.horaInicio} às ${faixa.horaFim}.`, conflitos: [] };
}

export async function apagarDisciplinaGrade(turmaDisciplinaId: string) {
  const user = await requireCoordenacao("turmas");
  const aula = await prisma.turmaDisciplina.findUnique({ where: { id: turmaDisciplinaId }, select: { turmaId: true } });
  if (!aula) return;
  await exigirTurmaDoNucleo(user, aula.turmaId);
  await prisma.turmaDisciplina.delete({ where: { id: turmaDisciplinaId } });
  updateTag(ETIQUETA_AGENDA);
  revalidatePath("/gestao/turmas");
  revalidatePath("/aluno");
}

export async function criarDepoimento(_prevState: string | undefined, formData: FormData) {
  const user = await requireCoordenacao();

  const nome = formData.get("nome") as string;
  const curso = formData.get("curso") as string;
  const universidade = formData.get("universidade") as string;
  const foto = formData.get("foto") as File | null;
  const quote = formData.get("quote") as string;

  if (!nome || !quote) return "Preencha nome e depoimento.";

  let fotoUrl: string | null;
  try {
    fotoUrl = await salvarArquivo(foto, "depoimentos");
  } catch (error) {
    if (error instanceof ArquivoInvalidoError) return error.message;
    throw error;
  }

  await prisma.depoimento.create({
    data: { nome, curso, universidade, fotoUrl, quote, nucleoId: user.nucleoId },
  });

  revalidatePath("/gestao/historias");
  revalidatePath("/");
  return undefined;
}

export async function editarDepoimento(_prevState: string | undefined, formData: FormData) {
  const user = await requireCoordenacao();
  const depoimento = await prisma.depoimento.findUnique({ where: { id: String(formData.get("depoimentoId")) } });
  if (!depoimento || depoimento.nucleoId !== user.nucleoId) return "História não encontrada neste núcleo.";

  const texto = (campo: string) => String(formData.get(campo) ?? "").trim();
  if (!texto("nome") || !texto("quote")) return "Preencha nome e depoimento.";

  let fotoUrl = formData.get("removerFoto") === "on" ? null : depoimento.fotoUrl;
  try {
    fotoUrl = (await salvarArquivo(formData.get("foto") as File | null, "depoimentos")) ?? fotoUrl;
  } catch (error) {
    if (error instanceof ArquivoInvalidoError) return error.message;
    throw error;
  }

  await prisma.depoimento.update({
    where: { id: depoimento.id },
    data: { nome: texto("nome"), curso: texto("curso"), universidade: texto("universidade"), quote: texto("quote"), fotoUrl },
  });

  revalidatePath("/gestao/historias");
  revalidatePath("/");
  revalidatePath("/nucleos/[slug]", "page");
  return "História atualizada!";
}

export async function apagarDepoimento(depoimentoId: string) {
  const user = await requireCoordenacao();
  const depoimento = await prisma.depoimento.findUnique({ where: { id: depoimentoId } });
  if (!depoimento || depoimento.nucleoId !== user.nucleoId) {
    throw new Error("Depoimento não encontrado neste núcleo.");
  }
  await prisma.depoimento.delete({ where: { id: depoimentoId } });
  revalidatePath("/gestao/historias");
  revalidatePath("/");
}

export async function criarGaleriaEvento(_prevState: string | undefined, formData: FormData) {
  const user = await requireGestao("eventos");

  const legenda = formData.get("legenda") as string;
  const dataStr = formData.get("data") as string;
  const imagem = formData.get("imagem") as File | null;
  let instagramUrl = (formData.get("instagramUrl") as string).trim();

  if ((!imagem || imagem.size === 0) && !instagramUrl) {
    return "Envie uma foto ou cole o link do post do Instagram.";
  }

  if (instagramUrl && !/^https?:\/\//i.test(instagramUrl)) {
    instagramUrl = `https://${instagramUrl}`;
  }

  let imagemUrl: string | null = null;
  if (imagem && imagem.size > 0) {
    try {
      imagemUrl = await salvarArquivo(imagem, "galeria-eventos");
    } catch (error) {
      if (error instanceof ArquivoInvalidoError) return error.message;
      throw error;
    }
  }

  await prisma.galeriaEvento.create({
    data: {
      imagemUrl,
      instagramUrl: instagramUrl || null,
      legenda: legenda || null,
      data: dataStr ? new Date(dataStr) : new Date(),
      nucleoId: user.nucleoId,
      criadoPorId: user.id,
    },
  });

  revalidatePath("/gestao/eventos");
  revalidatePath("/eventos");
  return undefined;
}

export async function apagarGaleriaEvento(itemId: string) {
  const user = await requireGestao("eventos");
  const item = await prisma.galeriaEvento.findUnique({ where: { id: itemId } });
  if (!item || item.nucleoId !== user.nucleoId) {
    throw new Error("Foto não encontrada neste núcleo.");
  }
  exigirAutoria(user, item.criadoPorId);
  await prisma.galeriaEvento.delete({ where: { id: itemId } });
  revalidatePath("/gestao/eventos");
  revalidatePath("/eventos");
}

export async function criarProfessor(_prevState: string | undefined, formData: FormData) {
  const user = await requireCoordenacao();

  const nome = formData.get("nome") as string;
  const email = formData.get("email") as string;
  const senha = formData.get("senha") as string;
  const telefone = formData.get("telefone") as string;
  const materia = formData.get("materia") as string;
  const foto = formData.get("foto") as File | null;

  if (!nome || !email || !senha) return "Preencha nome, e-mail e senha.";
  const erroSenha = validarSenhaForte(senha);
  if (erroSenha) return erroSenha;

  const existente = await prisma.user.findUnique({ where: { email } });
  if (existente) return "Já existe um usuário com este e-mail.";

  let fotoUrl: string | null;
  try {
    fotoUrl = await salvarArquivo(foto, "professores");
  } catch (error) {
    if (error instanceof ArquivoInvalidoError) return error.message;
    throw error;
  }
  const passwordHash = await bcrypt.hash(senha, 10);

  await prisma.user.create({
    data: {
      nome,
      email,
      passwordHash,
      role: "PROFESSOR",
      nucleoId: user.nucleoId,
      telefone: telefone || null,
      materia: materia || null,
      fotoUrl,
    },
  });

  revalidatePath("/gestao/professores");
  return undefined;
}

export async function registrarFrequencia(
  estudanteId: string,
  turmaId: string,
  presente: boolean,
  dataISO?: string,
  periodo: string = ""
) {
  const user = await requireGestao("frequencia");
  if (!periodoValido(periodo)) throw new Error("Período inválido.");
  await exigirTurmaDoNucleo(user, turmaId);

  const data = dataISO ? new Date(`${dataISO}T00:00:00`) : new Date();
  data.setHours(0, 0, 0, 0);

  await prisma.frequencia.upsert({
    where: {
      estudanteId_turmaId_data_periodo: { estudanteId, turmaId, data, periodo },
    },
    update: { presente },
    create: { estudanteId, turmaId, data, periodo, presente },
  });

  revalidatePath("/gestao");
  revalidatePath("/gestao/frequencia");
}

export async function criarTurma(_prevState: string | undefined, formData: FormData) {
  const user = await requireCoordenacao();

  const nome = formData.get("nome") as string;
  const horarios = lerHorarios(formData.get("horarios"));
  const capacidade = formData.get("capacidade") as string;
  const whatsappLink = formData.get("whatsappLink") as string;

  if (!nome || !capacidade) return "Preencha nome e capacidade.";
  const erroHorarios = erroNosHorarios(horarios);
  if (erroHorarios) return erroHorarios;

  const nucleo = await prisma.nucleo.findUnique({ where: { id: user.nucleoId! }, select: { slug: true } });

  await prisma.turma.create({
    data: {
      nome,
      periodo: textoDosHorarios(horarios),
      horarios,
      capacidade: Number(capacidade),
      whatsappLink: whatsappLink || null,
      nucleoId: user.nucleoId!,
    },
  });

  revalidatePath("/gestao/turmas");
  revalidatePath("/");
  revalidatePath("/nucleos");
  if (nucleo) {
    revalidatePath(`/nucleos/${nucleo.slug}`);
    revalidatePath(`/nucleos/${nucleo.slug}/inscricao`);
  }
  return undefined;
}

export type AulaDuplicada = { disciplinaId: string; professorId: string; diaSemana: string; horaInicio: string; horaFim: string };

// Cria uma turma nova a partir de outra. Matrículas, frequência, avisos e materiais ficam só na original.
export async function duplicarTurma(dados: {
  origemId: string;
  nome: string;
  capacidade: number;
  whatsappLink: string;
  aberta: boolean;
  horarios: unknown;
  aulas: AulaDuplicada[];
}): Promise<string | undefined> {
  const user = await requireCoordenacao();

  const origem = await prisma.turma.findUnique({
    where: { id: String(dados.origemId) },
    include: { disciplinas: true, nucleo: { select: { slug: true } } },
  });
  if (!origem || origem.nucleoId !== user.nucleoId) return "Turma não encontrada neste núcleo.";

  const nome = String(dados.nome ?? "").trim();
  const capacidade = Number(dados.capacidade);
  if (!nome) return "Preencha o nome da turma nova.";
  if (!Number.isInteger(capacidade) || capacidade < 1) return "Preencha a capacidade da turma nova.";
  const horarios = lerHorarios(dados.horarios);
  const erroHorarios = erroNosHorarios(horarios);
  if (erroHorarios) return erroHorarios;

  const professores = await prisma.user.findMany({ where: { nucleoId: origem.nucleoId, role: "PROFESSOR" }, select: { id: true } });
  const professoresOk = new Set([...professores.map((p) => p.id), ...origem.disciplinas.map((d) => d.professorId)]);
  const disciplinasOk = new Set(origem.disciplinas.map((d) => d.disciplinaId));
  const diasOk = new Set([...DIAS_GRADE, ...origem.disciplinas.map((d) => d.diaSemana)]);
  const aulas = (Array.isArray(dados.aulas) ? dados.aulas : []).map((a) => ({
    disciplinaId: String(a.disciplinaId),
    professorId: String(a.professorId),
    diaSemana: String(a.diaSemana),
    horaInicio: String(a.horaInicio),
    horaFim: String(a.horaFim),
  }));
  for (const a of aulas) {
    if (!disciplinasOk.has(a.disciplinaId) || !professoresOk.has(a.professorId) || !diasOk.has(a.diaSemana)) return "Há uma aula com dados inválidos na grade.";
    if (!horaValida(a.horaInicio) || !horaValida(a.horaFim)) return "Preencha o horário de todas as aulas.";
    if (a.horaFim <= a.horaInicio) return "Em uma das aulas, o término está antes do início.";
  }

  const nova = await prisma.turma.create({
    data: {
      nome,
      capacidade,
      horarios,
      periodo: textoDosHorarios(horarios),
      whatsappLink: String(dados.whatsappLink ?? "").trim() || null,
      ativo: dados.aberta === true,
      nucleoId: origem.nucleoId,
      disciplinas: { create: aulas },
    },
  });

  revalidatePath("/gestao/turmas");
  revalidatePath("/");
  revalidatePath("/nucleos");
  revalidatePath(`/nucleos/${origem.nucleo.slug}`);
  revalidatePath(`/nucleos/${origem.nucleo.slug}/inscricao`);
  redirect(`/gestao/turmas?turma=${nova.id}`);
}

export async function atualizarTurmaWhatsapp(
  _prevState: string | undefined,
  formData: FormData
) {
  const user = await requireCoordenacao("turmas");

  const turmaId = formData.get("turmaId") as string;
  const whatsappLink = formData.get("whatsappLink") as string;

  const turma = await prisma.turma.findUnique({ where: { id: turmaId } });
  if (!turma || turma.nucleoId !== user.nucleoId) return "Turma não encontrada.";

  await prisma.turma.update({
    where: { id: turmaId },
    data: { whatsappLink: whatsappLink || null },
  });

  revalidatePath("/gestao/turmas");
  revalidatePath("/aluno");
  return "Link salvo!";
}

export async function editarTurma(_prevState: string | undefined, formData: FormData) {
  const user = await requireCoordenacao("turmas");

  const turmaId = formData.get("turmaId") as string;
  const nome = formData.get("nome") as string;
  const horarios = lerHorarios(formData.get("horarios"));
  const capacidade = formData.get("capacidade") as string;

  const turma = await prisma.turma.findUnique({
    where: { id: turmaId },
    include: { nucleo: { select: { slug: true } } },
  });
  if (!turma || turma.nucleoId !== user.nucleoId) return "Turma não encontrada.";
  if (!nome || !capacidade) return "Preencha nome e capacidade.";
  const erroHorarios = erroNosHorarios(horarios);
  if (erroHorarios) return erroHorarios;

  await prisma.turma.update({
    where: { id: turmaId },
    data: { nome, periodo: textoDosHorarios(horarios), horarios, capacidade: Number(capacidade) },
  });

  updateTag(ETIQUETA_AGENDA);
  revalidatePath("/gestao/turmas");
  revalidatePath("/");
  revalidatePath("/nucleos");
  revalidatePath(`/nucleos/${turma.nucleo.slug}`);
  revalidatePath(`/nucleos/${turma.nucleo.slug}/inscricao`);
  return "Turma atualizada!";
}

export async function alternarTurmaAtiva(turmaId: string) {
  const user = await requireCoordenacao();

  const turma = await prisma.turma.findUnique({
    where: { id: turmaId },
    include: { nucleo: { select: { slug: true } } },
  });
  if (!turma || turma.nucleoId !== user.nucleoId) throw new Error("Turma não encontrada.");

  await prisma.turma.update({
    where: { id: turmaId },
    data: { ativo: !turma.ativo },
  });

  revalidatePath("/gestao/turmas");
  revalidatePath("/");
  revalidatePath("/nucleos");
  revalidatePath(`/nucleos/${turma.nucleo.slug}`);
  revalidatePath(`/nucleos/${turma.nucleo.slug}/inscricao`);
}

export async function atualizarProfessor(_prevState: string | undefined, formData: FormData) {
  const user = await requireCoordenacao();

  const professorId = formData.get("professorId") as string;
  const nome = formData.get("nome") as string;
  const email = formData.get("email") as string;
  const telefone = formData.get("telefone") as string;
  const materia = formData.get("materia") as string;
  const foto = formData.get("foto") as File | null;

  const professor = await prisma.user.findUnique({ where: { id: professorId } });
  if (!professor || professor.nucleoId !== user.nucleoId) return "Professor não encontrado neste núcleo.";

  if (!nome) return "Preencha o nome.";
  if (!email) return "Preencha o e-mail.";

  if (email !== professor.email) {
    const emailExistente = await prisma.user.findUnique({ where: { email } });
    if (emailExistente) return "Já existe um usuário com esse e-mail.";
  }

  let fotoUrl: string | null;
  try {
    fotoUrl = await salvarArquivo(foto, "professores");
  } catch (error) {
    if (error instanceof ArquivoInvalidoError) return error.message;
    throw error;
  }

  await prisma.user.update({
    where: { id: professorId },
    data: {
      nome,
      email,
      telefone: telefone || null,
      materia: materia || null,
      ...(fotoUrl ? { fotoUrl } : {}),
    },
  });

  revalidatePath("/gestao/professores");
  revalidatePath("/gestao/historias");
  revalidatePath(`/gestao/professores/${professorId}`);
  return "Dados atualizados!";
}

export async function removerFotoProfessor(professorId: string) {
  const user = await requireCoordenacao();

  const professor = await prisma.user.findUnique({ where: { id: professorId } });
  if (!professor || professor.nucleoId !== user.nucleoId) throw new Error("Professor não encontrado neste núcleo.");

  await prisma.user.update({
    where: { id: professorId },
    data: { fotoUrl: null },
  });

  revalidatePath("/gestao/professores");
  revalidatePath("/gestao/historias");
  revalidatePath(`/gestao/professores/${professorId}`);
}

export async function apagarProfessor(professorId: string) {
  const user = await requireCoordenacao();

  const professor = await prisma.user.findUnique({ where: { id: professorId } });
  if (!professor || professor.nucleoId !== user.nucleoId) {
    throw new Error("Professor não encontrado neste núcleo.");
  }

  await prisma.turmaDisciplina.deleteMany({ where: { professorId } });
  await prisma.user.delete({ where: { id: professorId } });

  revalidatePath("/gestao/professores");
  revalidatePath("/gestao/turmas");
}

export async function atualizarFotoNucleo(_prevState: string | undefined, formData: FormData) {
  const user = await requireCoordenacao();
  if (!user.nucleoId) return "Núcleo não encontrado.";

  const foto = formData.get("foto") as File | null;
  if (!foto || foto.size === 0) return "Selecione uma foto.";

  let fotoUrl: string | null;
  try {
    fotoUrl = await salvarArquivo(foto, "nucleos");
  } catch (error) {
    if (error instanceof ArquivoInvalidoError) return error.message;
    throw error;
  }

  await prisma.nucleo.update({
    where: { id: user.nucleoId },
    data: { fotoUrl },
  });

  revalidatePath("/gestao/perfil");
  revalidatePath("/");
  return "Foto de capa atualizada!";
}

export async function atualizarInstagramNucleo(
  _prevState: string | undefined,
  formData: FormData
) {
  const user = await requireCoordenacao();
  if (!user.nucleoId) return "Núcleo não encontrado.";

  const instagram = formData.get("instagram") as string;

  await prisma.nucleo.update({
    where: { id: user.nucleoId },
    data: { instagram: instagram || null },
  });

  revalidatePath("/gestao/perfil");
  revalidatePath("/nucleos");
  return "Instagram atualizado!";
}

export async function atualizarGoogleSheetsNucleo(
  _prevState: string | undefined,
  formData: FormData
) {
  const user = await requireCoordenacao();
  if (!user.nucleoId) return "Núcleo não encontrado.";

  const googleSheetsUrl = formData.get("googleSheetsUrl") as string;

  await prisma.nucleo.update({
    where: { id: user.nucleoId },
    data: { googleSheetsUrl: googleSheetsUrl || null },
  });

  revalidatePath("/gestao/perfil");
  revalidatePath("/gestao/estudantes");
  return "Link da planilha atualizado!";
}

export async function criarSimulado(_prevState: string | undefined, formData: FormData) {
  const user = await requireCoordenacao("simulados");

  const nome = formData.get("nome") as string;
  const data = formData.get("data") as string;
  const gabarito = formData.get("gabarito") as string;
  const gabaritoIngles = (formData.get("gabaritoIngles") as string) || null;
  const gabaritoEspanhol = (formData.get("gabaritoEspanhol") as string) || null;
  const gabaritoFrances = (formData.get("gabaritoFrances") as string) || null;

  if (!nome || !data || !gabarito) return "Preencha nome, data e gabarito.";

  await prisma.simulado.create({
    data: {
      nome,
      data: new Date(data),
      gabarito: gabarito.trim(),
      gabaritoIngles,
      gabaritoEspanhol,
      gabaritoFrances,
      nucleoId: user.nucleoId!,
    },
  });

  revalidatePath("/gestao/simulados");
  return undefined;
}

export async function editarGabaritoSimulado(_prevState: string | undefined, formData: FormData) {
  const user = await requireCoordenacao("simulados");

  const simuladoId = formData.get("simuladoId") as string;
  const gabarito = formData.get("gabarito") as string;
  const gabaritoIngles = (formData.get("gabaritoIngles") as string) || null;
  const gabaritoEspanhol = (formData.get("gabaritoEspanhol") as string) || null;
  const gabaritoFrances = (formData.get("gabaritoFrances") as string) || null;

  if (!gabarito) return "Preencha o gabarito.";

  const simuladoAtualizado = {
    gabarito: gabarito.trim(),
    gabaritoIngles,
    gabaritoEspanhol,
    gabaritoFrances,
  };
  await exigirSimuladoDoNucleo(user, simuladoId);
  const respostas = await prisma.simuladoResposta.findMany({ where: { simuladoId } });

  await prisma.$transaction([
    prisma.simulado.update({ where: { id: simuladoId }, data: simuladoAtualizado }),
    ...respostas.map((r) =>
      prisma.simuladoResposta.update({
        where: { id: r.id },
        data: {
          nota: corrigirComLingua(simuladoAtualizado, r.respostas, r.linguaEscolhida),
          corrigidoManualmente: false,
        },
      })
    ),
  ]);

  revalidatePath("/gestao/simulados");
  return undefined;
}

// O PDF em si já foi pro Vercel Blob direto do navegador (ver
// /api/upload-prova) — aqui só salvamos a URL resultante, um payload minúsculo
// que nunca esbarra no limite de corpo de requisição das funções do Vercel.
export async function buscarResultadosSimuladoPorMaterias(simuladoId: string, materias: string[]) {
  const user = await requireCoordenacao("simulados");
  await exigirSimuladoDoNucleo(user, simuladoId);
  return getEstatisticasSimuladoPorSecoes(simuladoId, materias, 1000);
}

export async function salvarUrlProvaSimulado(simuladoId: string, url: string) {
  const user = await requireCoordenacao("simulados");
  await exigirSimuladoDoNucleo(user, simuladoId);
  await prisma.simulado.update({ where: { id: simuladoId }, data: { arquivoProva: url } });
  revalidatePath("/gestao/simulados");
  revalidatePath("/gestao/simulados/minhas-questoes");
}

export async function apagarSimulado(simuladoId: string) {
  await requireCoordenacao();
  await prisma.simuladoResposta.deleteMany({ where: { simuladoId } });
  await prisma.simulado.delete({ where: { id: simuladoId } });
  revalidatePath("/gestao/simulados");
}

export async function lancarResposta(_prevState: string | undefined, formData: FormData) {
  const user = await requireGestao("simulados");

  const simuladoId = formData.get("simuladoId") as string;
  const respostaId = (formData.get("respostaId") as string) || null;
  const nomeCompleto = (formData.get("nomeCompleto") as string)?.trim();
  const dataNascimentoStr = formData.get("dataNascimento") as string;
  const respostas = formData.get("respostas") as string;
  const linguaEscolhida = (formData.get("linguaEscolhida") as string) || null;
  const foto = formData.get("foto") as File | null;

  if (!nomeCompleto) return "Digite o nome completo do estudante.";
  if (!respostas) return "Digite as respostas marcadas.";

  const simulado = await prisma.simulado.findUnique({ where: { id: simuladoId } });
  if (!simulado || (user.role !== "ADMIN" && simulado.nucleoId !== user.nucleoId)) return "Simulado não encontrado.";
  if (respostaId) {
    const atual = await prisma.simuladoResposta.findUnique({ where: { id: respostaId }, select: { simuladoId: true } });
    if (atual?.simuladoId !== simuladoId) return "Cartão-resposta não encontrado.";
  }

  const nota = corrigirComLingua(simulado, respostas, linguaEscolhida);
  // UTC (Z) — mesma data string tem que virar sempre o mesmo instante,
  // independente do fuso de onde o código roda (ver consulta.ts).
  const dataNascimento = dataNascimentoStr ? new Date(`${dataNascimentoStr}T00:00:00Z`) : null;

  let fotoCartaoResposta: string | undefined;
  if (foto && foto.size > 0) {
    try {
      fotoCartaoResposta = (await salvarArquivo(foto, "cartoes-resposta")) ?? undefined;
    } catch (error) {
      if (error instanceof ArquivoInvalidoError) return error.message;
      throw error;
    }
  }

  if (respostaId) {
    await prisma.simuladoResposta.update({
      where: { id: respostaId },
      data: {
        nomeCompleto,
        dataNascimento,
        respostas: respostas.trim(),
        linguaEscolhida,
        nota,
        corrigidoManualmente: false,
        ...(fotoCartaoResposta ? { fotoCartaoResposta } : {}),
      },
    });
  } else {
    await prisma.simuladoResposta.create({
      data: {
        simuladoId,
        nomeCompleto,
        dataNascimento,
        respostas: respostas.trim(),
        linguaEscolhida,
        nota,
        fotoCartaoResposta,
      },
    });
  }

  revalidatePath("/gestao/simulados");
  return undefined;
}

export async function apagarRespostaSimulado(respostaId: string) {
  await requireGestao();
  await prisma.simuladoResposta.delete({ where: { id: respostaId } });
  revalidatePath("/gestao/simulados");
}

export async function corrigirRespostaManual(
  _prevState: string | undefined,
  formData: FormData
) {
  const user = await requireGestao("simulados");

  const respostaId = formData.get("respostaId") as string;
  const nota = formData.get("nota") as string;

  if (nota === "") return "Informe a nota.";

  const atual = await prisma.simuladoResposta.findUnique({ where: { id: respostaId }, select: { simuladoId: true } });
  if (!atual) return "Cartão-resposta não encontrado.";
  await exigirSimuladoDoNucleo(user, atual.simuladoId);

  await prisma.simuladoResposta.update({
    where: { id: respostaId },
    data: { nota: Number(nota), corrigidoManualmente: true },
  });

  revalidatePath("/gestao/simulados");
  return undefined;
}

export async function apagarAviso(avisoId: string) {
  const user = await requireGestao("avisos");

  const aviso = await prisma.aviso.findUnique({ where: { id: avisoId } });
  if (!aviso || aviso.nucleoId !== user.nucleoId) {
    throw new Error("Aviso não encontrado neste núcleo.");
  }

  exigirAutoria(user, aviso.criadoPorId);
  await prisma.aviso.delete({ where: { id: avisoId } });

  revalidatePath("/gestao");
  revalidatePath("/gestao/avisos");
}

const PAPEIS_NUCLEO_EDITAVEIS = ["PROFESSOR", "APOIO_PSICOSSOCIAL", PAPEL_PEDAGOGICO, "MONITOR"];

export async function criarUsuarioNucleo(_prevState: string | undefined, formData: FormData) {
  const gestor = await requireCoordenacao();

  const nome = formData.get("nome") as string;
  const email = formData.get("email") as string;
  const senha = formData.get("senha") as string;
  const role = formData.get("role") as string;

  if (!nome || !email || !senha) return "Preencha nome, e-mail e senha.";
  const erroSenha = validarSenhaForte(senha);
  if (erroSenha) return erroSenha;
  if (!PAPEIS_NUCLEO_EDITAVEIS.includes(role)) return "Papel inválido.";

  const existente = await prisma.user.findUnique({ where: { email } });
  if (existente) return "Já existe um usuário com esse e-mail.";

  const passwordHash = await bcrypt.hash(senha, 10);

  await prisma.user.create({
    data: {
      nome,
      email,
      passwordHash,
      role: role as "PROFESSOR" | "APOIO_PSICOSSOCIAL" | "APOIO_PEDAGOGICO" | "MONITOR",
      areasPedagogicas: role === PAPEL_PEDAGOGICO ? TODAS_AREAS : [],
      nucleoId: gestor.nucleoId!,
    },
  });

  revalidatePath("/gestao/usuarios");
  return "Usuário criado!";
}

export async function alterarAcessoUsuarioNucleo(
  _prevState: string | undefined,
  formData: FormData
) {
  const gestor = await requireCoordenacao();

  const userId = formData.get("userId") as string;
  const email = formData.get("email") as string;
  const role = formData.get("role") as string;

  if (!email) return "Preencha o e-mail.";
  if (!PAPEIS_NUCLEO_EDITAVEIS.includes(role)) return "Papel inválido.";

  const usuario = await prisma.user.findUnique({ where: { id: userId } });
  if (!usuario || usuario.nucleoId !== gestor.nucleoId) return "Usuário não encontrado neste núcleo.";
  if (!PAPEIS_NUCLEO_EDITAVEIS.includes(usuario.role)) {
    return "Esse usuário não pode ser editado por aqui.";
  }

  if (email !== usuario.email) {
    const emailExistente = await prisma.user.findUnique({ where: { email } });
    if (emailExistente) return "Já existe um usuário com esse e-mail.";
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      email,
      role: role as "PROFESSOR" | "APOIO_PSICOSSOCIAL" | "APOIO_PEDAGOGICO" | "MONITOR",
      // Ao virar apoio pedagógico começa com tudo ligado; ao deixar de ser, zera.
      ...(role !== usuario.role ? { areasPedagogicas: role === PAPEL_PEDAGOGICO ? TODAS_AREAS : [] } : {}),
    },
  });

  revalidatePath("/gestao/usuarios");
  return "Acesso atualizado!";
}

export async function atualizarAreasPedagogicas(_prevState: string | undefined, formData: FormData) {
  const gestor = await requireCoordenacao();
  const userId = formData.get("userId") as string;

  const usuario = await prisma.user.findUnique({ where: { id: userId }, select: { nucleoId: true, role: true } });
  if (!usuario || usuario.nucleoId !== gestor.nucleoId || usuario.role !== PAPEL_PEDAGOGICO) {
    return "Usuário não encontrado neste núcleo.";
  }

  await prisma.user.update({
    where: { id: userId },
    data: { areasPedagogicas: areasValidas(formData.getAll("areas").map(String)) },
  });

  revalidatePath("/gestao/usuarios");
  return "Áreas atualizadas!";
}

export async function redefinirSenhaUsuarioNucleo(
  _prevState: string | undefined,
  formData: FormData
) {
  const gestor = await requireCoordenacao();

  const userId = formData.get("userId") as string;
  const novaSenha = formData.get("novaSenha") as string;

  if (!novaSenha) return "Preencha a nova senha.";
  const erroSenha = validarSenhaForte(novaSenha);
  if (erroSenha) return erroSenha;

  const usuario = await prisma.user.findUnique({ where: { id: userId } });
  if (!usuario || usuario.nucleoId !== gestor.nucleoId) return "Usuário não encontrado neste núcleo.";

  const passwordHash = await bcrypt.hash(novaSenha, 10);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });

  revalidatePath("/gestao/usuarios");
  return "Senha redefinida!";
}

export async function criarQuestaoBanco(_prevState: string | undefined, formData: FormData) {
  await requireGestao("questoes");

  const prova = formData.get("prova") as string;
  const materia = formData.get("materia") as string;
  const anoStr = formData.get("ano") as string;
  const enunciado = formData.get("enunciado") as string;
  const opcaoA = formData.get("opcaoA") as string;
  const opcaoB = formData.get("opcaoB") as string;
  const opcaoC = formData.get("opcaoC") as string;
  const opcaoD = formData.get("opcaoD") as string;
  const opcaoE = formData.get("opcaoE") as string;
  const respostaCorreta = formData.get("respostaCorreta") as string;
  const subtema = formData.get("subtema") as string;

  if (!prova || !materia || !enunciado || !opcaoA || !opcaoB || !opcaoC || !opcaoD || !respostaCorreta) {
    return "Preencha prova, matéria, enunciado, as alternativas e a resposta correta.";
  }

  await prisma.questaoBanco.create({
    data: {
      prova,
      materia,
      ano: anoStr ? Number(anoStr) : null,
      enunciado,
      opcaoA,
      opcaoB,
      opcaoC,
      opcaoD,
      opcaoE: opcaoE || null,
      respostaCorreta,
      subtema: subtema || null,
    },
  });

  revalidatePath("/admin/questoes");
  revalidatePath("/gestao/questoes");
  return "Questão adicionada!";
}

export async function editarQuestaoBanco(_prevState: string | undefined, formData: FormData) {
  await requireGestao("questoes");

  const questaoId = formData.get("questaoId") as string;
  const prova = formData.get("prova") as string;
  const materia = formData.get("materia") as string;
  const anoStr = formData.get("ano") as string;
  const enunciado = formData.get("enunciado") as string;
  const imagemUrl = formData.get("imagemUrl") as string;
  const opcaoA = formData.get("opcaoA") as string;
  const opcaoB = formData.get("opcaoB") as string;
  const opcaoC = formData.get("opcaoC") as string;
  const opcaoD = formData.get("opcaoD") as string;
  const opcaoE = formData.get("opcaoE") as string;
  const respostaCorreta = formData.get("respostaCorreta") as string;
  const subtema = formData.get("subtema") as string;

  if (!questaoId || !prova || !materia || !enunciado || !opcaoA || !opcaoB || !opcaoC || !opcaoD || !respostaCorreta) {
    return "Preencha prova, matéria, enunciado, as alternativas e a resposta correta.";
  }

  await prisma.questaoBanco.update({
    where: { id: questaoId },
    data: {
      prova,
      materia,
      ano: anoStr ? Number(anoStr) : null,
      enunciado,
      imagemUrl: imagemUrl || null,
      opcaoA,
      opcaoB,
      opcaoC,
      opcaoD,
      opcaoE: opcaoE || null,
      respostaCorreta,
      subtema: subtema || null,
    },
  });

  revalidatePath("/admin/questoes");
  revalidatePath("/gestao/questoes");
  revalidatePath("/gestao/simulados/minhas-questoes");
  return "Questão atualizada!";
}

export async function apagarQuestaoBanco(questaoId: string) {
  await requireGestao();
  await prisma.questaoBanco.delete({ where: { id: questaoId } });
  revalidatePath("/admin/questoes");
  revalidatePath("/gestao/questoes");
}

export async function importarEstudantesPlanilha(
  _prevState: string | undefined,
  formData: FormData
) {
  const user = await requireCoordenacao();
  if (!user.nucleoId) return "Núcleo não encontrado.";

  const turmaId = formData.get("turmaId") as string;
  if (!turmaId) return "Escolha a turma em que os alunos importados vão entrar.";

  const turma = await prisma.turma.findUnique({ where: { id: turmaId } });
  if (!turma || turma.nucleoId !== user.nucleoId) return "Turma não encontrada neste núcleo.";

  const arquivo = formData.get("arquivo") as File | null;
  if (!arquivo || arquivo.size === 0) return "Selecione o arquivo CSV exportado da planilha.";

  const mapeamentoTexto = formData.get("mapeamento") as string;
  if (!mapeamentoTexto) return "Mapeie as colunas da planilha antes de importar.";
  let mapeamento: Record<string, string>;
  try {
    mapeamento = JSON.parse(mapeamentoTexto);
  } catch {
    return "Mapeamento de colunas inválido.";
  }

  const idxDe = (campo: string) => {
    const entrada = Object.entries(mapeamento).find(([, v]) => v === campo);
    return entrada ? Number(entrada[0]) : -1;
  };

  const idxEmail = idxDe("email");
  const idxNome = idxDe("nome");
  const idxTelefone = idxDe("telefone");
  const idxNascimento = idxDe("dataNascimento");
  const idxSituacaoEscolar = idxDe("situacaoEscolar");
  const idxEscola = idxDe("escola");
  const idxEscolaPublica = idxDe("escolaPublica");
  const idxCidade = idxDe("municipio");
  const idxBairro = idxDe("bairro");
  const idxSexo = idxDe("sexoGenero");
  const idxRacaCor = idxDe("racaCor");
  const idxCursoDesejado = idxDe("cursoDesejado");
  const idxProvas = idxDe("provasQueVaiFazer");
  const idxJaFezEnem = idxDe("jaFezEnem");
  const idxRendaFamiliar = idxDe("rendaFamiliar");
  const idxPessoasEmCasa = idxDe("pessoasEmCasa");
  const idxTrabalha = idxDe("trabalha");
  const idxMotivacao = idxDe("motivacao");

  if (idxEmail === -1 || idxNome === -1) {
    return "Mapeie ao menos as colunas de nome e e-mail antes de importar.";
  }

  const csvText = await arquivo.text();
  const linhas = parseCsv(csvText);
  if (linhas.length < 2) return "A planilha parece vazia.";

  // Senha aleatória que ninguém conhece: cada estudante cria a sua pelo código enviado por e-mail.
  const senhaPadrao = await bcrypt.hash(randomBytes(32).toString("base64url"), 10);

  let criados = 0;
  let matriculados = 0;
  let ignorados = 0;

  for (const linha of linhas.slice(1)) {
    const email = (linha[idxEmail] ?? "").trim().toLowerCase();
    const nome = (linha[idxNome] ?? "").trim();
    const telefone = idxTelefone !== -1 ? (linha[idxTelefone] ?? "").trim() : "";
    const dataNascimento = idxNascimento !== -1 ? parseDataBr(linha[idxNascimento] ?? "") : null;
    const situacaoEscolar =
      idxSituacaoEscolar !== -1 ? classificarSituacaoEscolar(linha[idxSituacaoEscolar] ?? "") : undefined;
    const escola = idxEscola !== -1 ? (linha[idxEscola] ?? "").trim() : "";
    const escolaPublica = idxEscolaPublica !== -1 ? classificarSimNao(linha[idxEscolaPublica] ?? "") : undefined;
    const municipio = idxCidade !== -1 ? (linha[idxCidade] ?? "").trim() : "";
    const bairro = idxBairro !== -1 ? (linha[idxBairro] ?? "").trim() : "";
    const sexoGenero = idxSexo !== -1 ? classificarSexoGenero(linha[idxSexo] ?? "") ?? "" : "";
    const racaCor = idxRacaCor !== -1 ? classificarRacaCor(linha[idxRacaCor] ?? "") ?? "" : "";
    const cursoDesejado = idxCursoDesejado !== -1 ? (linha[idxCursoDesejado] ?? "").trim() : "";
    const provasQueVaiFazer = idxProvas !== -1 ? classificarProvas(linha[idxProvas] ?? "") : undefined;
    const jaFezEnem = idxJaFezEnem !== -1 ? classificarSimNao(linha[idxJaFezEnem] ?? "") : undefined;
    const rendaFamiliar =
      idxRendaFamiliar !== -1 ? classificarRendaFamiliar(linha[idxRendaFamiliar] ?? "") : undefined;
    const pessoasEmCasaTexto = idxPessoasEmCasa !== -1 ? (linha[idxPessoasEmCasa] ?? "").trim() : "";
    const pessoasEmCasa = pessoasEmCasaTexto ? Number(pessoasEmCasaTexto.replace(/\D/g, "")) : undefined;
    const trabalha = idxTrabalha !== -1 ? classificarSimNao(linha[idxTrabalha] ?? "") : undefined;
    const motivacao = idxMotivacao !== -1 ? (linha[idxMotivacao] ?? "").trim() : "";

    if (!email || !nome) {
      ignorados++;
      continue;
    }

    let usuario = await prisma.user.findUnique({ where: { email } });

    if (!usuario) {
      usuario = await prisma.user.create({
        data: {
          email,
          nome,
          telefone: telefone || null,
          passwordHash: senhaPadrao,
          role: "ESTUDANTE",
          nucleoId: user.nucleoId,
          precisaTrocarSenha: true,
        },
      });
      criados++;
    } else if (usuario.role !== "ESTUDANTE") {
      ignorados++;
      continue;
    }

    const estudanteExistente = await prisma.estudante.findUnique({ where: { userId: usuario.id } });
    // A reimportação deve corrigir dados errados: o valor novo da planilha
    // prevalece quando presente, mantendo o valor atual só se a planilha vier vazia.
    const preencher = <T,>(atual: T | null | undefined, novo: T | undefined) =>
      novo ?? atual ?? undefined;

    let estudante;
    if (estudanteExistente) {
      const dadosAtualizacao = {
          dataNascimento: preencher(estudanteExistente.dataNascimento, dataNascimento),
          situacaoEscolar: preencher(estudanteExistente.situacaoEscolar, situacaoEscolar),
          escola: preencher(estudanteExistente.escola, escola || undefined),
          escolaPublica: preencher(estudanteExistente.escolaPublica, escolaPublica),
          municipio: preencher(estudanteExistente.municipio, municipio || undefined),
          bairro: preencher(estudanteExistente.bairro, bairro || undefined),
          sexoGenero: preencher(estudanteExistente.sexoGenero, sexoGenero || undefined),
          racaCor: preencher(estudanteExistente.racaCor, racaCor || undefined),
          cursoDesejado: preencher(estudanteExistente.cursoDesejado, cursoDesejado || undefined),
          provasQueVaiFazer: preencher(estudanteExistente.provasQueVaiFazer, provasQueVaiFazer),
          jaFezEnem: preencher(estudanteExistente.jaFezEnem, jaFezEnem),
          rendaFamiliar: preencher(estudanteExistente.rendaFamiliar, rendaFamiliar),
          pessoasEmCasa: preencher(estudanteExistente.pessoasEmCasa, pessoasEmCasa),
          trabalha: preencher(estudanteExistente.trabalha, trabalha),
          motivacao: preencher(estudanteExistente.motivacao, motivacao || undefined),
      };
      estudante = await prisma.estudante.update({
        where: { userId: usuario.id },
        data: dadosAtualizacao,
      });
    } else {
      estudante = await prisma.estudante.create({
        data: {
          userId: usuario.id,
          codigo: await proximoCodigoEstudante(),
          status: "PRESENTE",
          dataNascimento: dataNascimento ?? undefined,
          situacaoEscolar,
          escola: escola || undefined,
          escolaPublica,
          municipio: municipio || undefined,
          bairro: bairro || undefined,
          sexoGenero: sexoGenero || undefined,
          racaCor: racaCor || undefined,
          cursoDesejado: cursoDesejado || undefined,
          provasQueVaiFazer,
          jaFezEnem,
          rendaFamiliar,
          pessoasEmCasa,
          trabalha,
          motivacao: motivacao || undefined,
        },
      });
    }

    const matriculaExistente = await prisma.matricula.findUnique({
      where: { estudanteId_turmaId: { estudanteId: estudante.id, turmaId } },
    });

    if (!matriculaExistente) {
      await prisma.matricula.create({
        data: { estudanteId: estudante.id, turmaId, status: "APROVADA" },
      });
      matriculados++;
    }
  }

  revalidatePath("/gestao/estudantes");
  revalidatePath("/gestao/turmas");
  return `Importação concluída: ${criados} aluno(s) novo(s) criado(s), ${matriculados} matrícula(s) adicionada(s), ${ignorados} linha(s) ignorada(s). Avise os alunos: na tela de entrada, clicar em "Primeiro acesso" e usar o e-mail cadastrado para criar a senha.`;
}

export async function apagarEstudante(estudanteId: string) {
  const user = await requireCoordenacao();

  const estudante = await prisma.estudante.findUnique({
    where: { id: estudanteId },
    include: { user: true },
  });
  if (!estudante || (user.role !== "ADMIN" && estudante.user.nucleoId !== user.nucleoId)) {
    throw new Error("Estudante não encontrado neste núcleo.");
  }

  // As fotos de presença vão para a lixeira do Drive; a coordenação decide se apaga de vez.
  const fotos = await prisma.presencaFoto.findMany({ where: { estudanteId }, select: { salaId: true, selfieId: true } });
  const idsDasFotos = fotos.flatMap((f) => [f.salaId, f.selfieId]).filter((i): i is string => !!i);
  if (idsDasFotos.length) await prisma.itemDrive.updateMany({ where: { id: { in: idsDasFotos }, excluidoEm: null }, data: { excluidoEm: new Date(), excluidoPorId: user.id } });
  await prisma.frequencia.deleteMany({ where: { estudanteId } });
  await prisma.simuladoResposta.deleteMany({ where: { estudanteId } });
  await prisma.redacao.deleteMany({ where: { estudanteId } });
  await prisma.matricula.deleteMany({ where: { estudanteId } });
  await prisma.estudante.delete({ where: { id: estudanteId } });
  await prisma.user.delete({ where: { id: estudante.userId } });

  revalidatePath("/gestao/estudantes");
  revalidatePath("/gestao/turmas");
}

export async function apagarTurma(turmaId: string) {
  const user = await requireCoordenacao();

  const turma = await prisma.turma.findUnique({ where: { id: turmaId } });
  if (!turma || turma.nucleoId !== user.nucleoId) {
    throw new Error("Turma não encontrada neste núcleo.");
  }

  await prisma.aviso.updateMany({ where: { turmaId }, data: { turmaId: null } });
  await prisma.monitoria.updateMany({ where: { turmaId }, data: { turmaId: null } });
  await prisma.frequencia.deleteMany({ where: { turmaId } });
  await prisma.matricula.deleteMany({ where: { turmaId } });
  await prisma.turmaDisciplina.deleteMany({ where: { turmaId } });
  await prisma.turma.delete({ where: { id: turmaId } });

  revalidatePath("/gestao/turmas");
  revalidatePath("/gestao/estudantes");
  revalidatePath("/");
  revalidatePath("/nucleos");
}

// Arquiva (ou reativa) um estudante do núcleo do coordenador. Nada é apagado:
// o cadastro, as notas e as frequências continuam guardados.
export async function arquivarEstudante(estudanteId: string, arquivar: boolean) {
  const user = await requireCoordenacao();
  const vinculo = await prisma.matricula.findFirst({
    where: { estudanteId, turma: { nucleoId: user.nucleoId ?? undefined } },
    select: { id: true },
  });
  if (!vinculo) throw new Error("Estudante não encontrado neste núcleo.");
  await prisma.estudante.update({
    where: { id: estudanteId },
    data: { arquivado: arquivar, arquivadoEm: arquivar ? new Date() : null },
  });
  revalidatePath("/gestao/estudantes");
}

// Torna ex-alunos (ou reativa) todos os estudantes de uma turma do núcleo.
// Não apaga nada: cadastro, notas e frequências continuam guardados.
export async function arquivarEstudantesDaTurma(turmaId: string, arquivar: boolean) {
  const user = await requireCoordenacao();
  const turma = await prisma.turma.findUnique({ where: { id: turmaId }, select: { nucleoId: true } });
  if (!turma || turma.nucleoId !== user.nucleoId) throw new Error("Turma não encontrada neste núcleo.");
  const matriculas = await prisma.matricula.findMany({ where: { turmaId }, select: { estudanteId: true } });
  const ids = [...new Set(matriculas.map((m) => m.estudanteId))];
  await prisma.estudante.updateMany({
    where: { id: { in: ids } },
    data: { arquivado: arquivar, arquivadoEm: arquivar ? new Date() : null },
  });
  // A turma some das listas ativas (Turmas, seletores) enquanto estiver arquivada.
  await prisma.turma.update({
    where: { id: turmaId },
    data: { arquivada: arquivar, arquivadaEm: arquivar ? new Date() : null },
  });
  revalidatePath("/gestao/estudantes");
  revalidatePath("/gestao/turmas");
  return ids.length;
}

// Primeiro acesso da coordenação: pasta do Drive e links do núcleo.
async function coordenacaoDoNucleo() {
  const session = await auth();
  if (!session?.user || session.user.role !== "COORDENACAO" || !session.user.nucleoId) return null;
  return { userId: session.user.id, nucleoId: session.user.nucleoId };
}

// Devolve o erro da pasta, ou null se ela estiver aberta.
export async function conferirPastaPrimeiroAcesso(link: string): Promise<string | null> {
  if (!(await coordenacaoDoNucleo())) return "Não autorizado.";
  const endereco = enderecoPastaDrive(String(link));
  if (!endereco) return ERRO_PASTA.inexistente;
  const situacao = await conferirPastaDrive(endereco);
  return situacao === "aberta" ? null : ERRO_PASTA[situacao];
}

export async function salvarPrimeiroAcesso(_prevState: string | undefined, formData: FormData) {
  const quem = await coordenacaoDoNucleo();
  if (!quem) return "Não autorizado.";

  const links = {
    pastaDriveUrl: String(formData.get("pastaDriveUrl") ?? "").trim(),
    googleSheetsUrl: String(formData.get("googleSheetsUrl") ?? "").trim(),
    instagram: String(formData.get("instagram") ?? "").trim(),
  };
  const erro = Object.values(errosDosLinks(links))[0] ?? (await conferirPastaPrimeiroAcesso(links.pastaDriveUrl));
  if (erro) return erro;

  await prisma.$transaction([
    prisma.nucleo.update({
      where: { id: quem.nucleoId },
      data: { ...links, pastaDriveUrl: enderecoPastaDrive(links.pastaDriveUrl) },
    }),
    prisma.user.update({ where: { id: quem.userId }, data: { onboardingConcluido: true } }),
  ]);

  revalidatePath("/gestao", "layout");
  return undefined;
}

export async function atualizarPastaDriveNucleo(
  _prevState: { erro?: string; link: string } | undefined,
  formData: FormData
): Promise<{ erro?: string; link: string }> {
  const link = String(formData.get("pastaDriveUrl") ?? "").trim();
  const quem = await coordenacaoDoNucleo();
  if (!quem) return { erro: "Não autorizado.", link };

  const endereco = enderecoPastaDrive(link);
  if (!endereco) return { erro: "Cole o link de uma pasta do Google Drive.", link };
  const erro = await conferirPastaPrimeiroAcesso(endereco);
  if (erro) return { erro, link };

  await prisma.nucleo.update({ where: { id: quem.nucleoId }, data: { pastaDriveUrl: endereco } });
  revalidatePath("/gestao/perfil");
  return { link: endereco };
}
