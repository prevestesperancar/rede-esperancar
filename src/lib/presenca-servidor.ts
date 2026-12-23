import { randomUUID } from "node:crypto";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { abrirSelo, selar } from "@/lib/bilhete";
import { emMinutos } from "@/lib/conflitos-grade";
import { ErroDrive, LIMITE_REDE_DRIVE, nomeLivre } from "@/lib/drive";
import { SISTEMA_PRESENCA, usoDaRede } from "@/lib/drive-acesso";
import { apagarObjetos, driveLigado, ehJpeg, enderecoDeEnvio, tamanhoReal } from "@/lib/drive-armazem";
import {
  FOLGA_ENVIO_MIN, JANELA_MIN, TAMANHO_MAXIMO_PRESENCA, dataDaFrequencia, estadoDaJanela, fimDaJanela, inicioNoDia, noBrasil, nomeDeArquivo, type Momento,
} from "@/lib/presenca";
import { enviarPush } from "@/lib/push";

export const textoAtual = () => prisma.textoAutorizacao.findFirst({ orderBy: { createdAt: "desc" } });

const DADOS_DA_TURMA = {
  id: true, nome: true, nucleoId: true, horarios: true, presencaFoto: true,
  disciplinas: { select: { diaSemana: true, horaInicio: true } },
} as const;

// null = a presença com foto ainda não existe para esta pessoa.
export async function situacaoDoEstudante(userId: string, agora: Momento = noBrasil()) {
  const [estudante, texto] = await Promise.all([
    prisma.estudante.findUnique({
      where: { userId },
      select: {
        id: true, arquivado: true, user: { select: { nome: true } },
        matriculas: { where: { status: "APROVADA", turma: { presencaFoto: true, arquivada: false } }, select: { turma: { select: DADOS_DA_TURMA } }, orderBy: { createdAt: "asc" } },
      },
    }),
    textoAtual(),
  ]);
  if (!estudante || estudante.arquivado || !texto || estudante.matriculas.length === 0) return null;

  // Com mais de uma turma, mostra a que está com a presença aberta agora, ou a próxima do dia.
  const PESO = { aberta: 0, antes: 1, encerrada: 2, "sem-aula": 3 };
  const semAula = await prisma.diaSemAula.findMany({ where: { dia: agora.dia, turmaId: { in: estudante.matriculas.map((m) => m.turma.id) } } });
  const [{ turma, inicio, estado }] = estudante.matriculas
    .map(({ turma }) => {
      const inicio = semAula.some((s) => s.turmaId === turma.id) ? null : inicioNoDia(agora.semana, turma.disciplinas, turma.horarios);
      return { turma, inicio, estado: estadoDaJanela(inicio, agora.minutos) };
    })
    .sort((a, b) => PESO[a.estado] - PESO[b.estado] || (a.inicio ?? "").localeCompare(b.inicio ?? ""));

  const [autorizacao, feita, frequencia] = await Promise.all([
    prisma.autorizacaoFoto.findUnique({ where: { estudanteId_textoId: { estudanteId: estudante.id, textoId: texto.id } } }),
    prisma.presencaFoto.findUnique({ where: { estudanteId_turmaId_dia: { estudanteId: estudante.id, turmaId: turma.id, dia: agora.dia } }, select: { createdAt: true } }),
    prisma.frequencia.findUnique({ where: { estudanteId_turmaId_data: { estudanteId: estudante.id, turmaId: turma.id, data: dataDaFrequencia(agora.dia) } }, select: { presente: true } }),
  ]);
  return {
    estudanteId: estudante.id, nome: estudante.user.nome, turma: { id: turma.id, nome: turma.nome, nucleoId: turma.nucleoId },
    texto: { id: texto.id, texto: texto.texto }, autorizado: !!autorizacao && !autorizacao.revogadaEm,
    inicio, fim: inicio ? fimDaJanela(inicio) : null, estado, feitaEm: feita?.createdAt ?? null, presente: frequencia?.presente ?? null, agora,
  };
}

type Bilhete = { userId: string; estudanteId: string; turmaId: string; dia: string; sala: string; selfie: string; ate: number };

export async function prepararPresenca(userId: string) {
  const s = await situacaoDoEstudante(userId);
  if (!s) throw new ErroDrive("A presença com foto não está disponível para você.");
  if (!s.autorizado) throw new ErroDrive("Falta autorizar o uso das fotos.");
  if (s.feitaEm) throw new ErroDrive("Sua presença de hoje já foi registrada.");
  if (s.estado !== "aberta") throw new ErroDrive("A presença não está aberta agora. Fale com a coordenação.");
  if (!(await driveLigado()) || (await usoDaRede()) + 2 * TAMANHO_MAXIMO_PRESENCA > LIMITE_REDE_DRIVE) throw new ErroDrive("Não foi possível guardar as fotos agora. Fale com a coordenação para marcar sua presença.");

  const base = `${s.turma.nucleoId}/presenca/${randomUUID()}`;
  const [sala, selfie] = [`${base}-sala`, `${base}-selfie`];
  const restante = emMinutos(s.inicio!) + JANELA_MIN + FOLGA_ENVIO_MIN - s.agora.minutos;
  const bilhete: Bilhete = { userId, estudanteId: s.estudanteId, turmaId: s.turma.id, dia: s.agora.dia, sala, selfie, ate: Date.now() + restante * 60_000 };
  const [urlSala, urlSelfie] = await Promise.all([enderecoDeEnvio(sala, "image/jpeg"), enderecoDeEnvio(selfie, "image/jpeg")]);
  return { urlSala, urlSelfie, bilhete: selar("presenca", bilhete) };
}

async function pastaDoSite(tx: Prisma.TransactionClient, nucleoId: string, paiId: string | null, nome: string) {
  const onde = { nucleoId, paiId, pasta: true, sistema: SISTEMA_PRESENCA, excluidoEm: null };
  const existente = await tx.itemDrive.findFirst({ where: paiId ? { ...onde, nome } : onde, select: { id: true } });
  if (existente) return existente.id;
  const usados = await tx.itemDrive.findMany({ where: { nucleoId, paiId, excluidoEm: null }, select: { nome: true } });
  return (await tx.itemDrive.create({ data: { nucleoId, paiId, pasta: true, sistema: SISTEMA_PRESENCA, nome: nomeLivre(nome, usados.map((u) => u.nome)) }, select: { id: true } })).id;
}

export async function concluirPresenca(userId: string, texto: string) {
  const b = abrirSelo<Bilhete>("presenca", texto);
  if (!b || b.userId !== userId) throw new ErroDrive("Envio inválido.");
  const onde = { estudanteId_turmaId_dia: { estudanteId: b.estudanteId, turmaId: b.turmaId, dia: b.dia } };
  if (await prisma.presencaFoto.findUnique({ where: onde })) return;
  if (b.ate < Date.now()) throw new ErroDrive("O tempo da presença acabou. Fale com a coordenação.");

  // Confere de novo: a turma pode ter sido desligada ou a autorização retirada nesse meio tempo.
  const s = await situacaoDoEstudante(userId);
  if (!s?.autorizado) throw new ErroDrive("Falta autorizar o uso das fotos.");
  const turma = await prisma.turma.findFirst({
    where: { id: b.turmaId, presencaFoto: true, matriculas: { some: { estudanteId: b.estudanteId, status: "APROVADA" } } },
    select: { nome: true, nucleoId: true },
  });
  if (!turma) throw new ErroDrive("A presença com foto não está disponível para você.");

  const tamanhos = await Promise.all([tamanhoReal(b.sala), tamanhoReal(b.selfie)]);
  if (tamanhos.some((t) => !t)) throw new ErroDrive("As fotos não chegaram inteiras. Tente de novo.");
  if (tamanhos.some((t) => t! > TAMANHO_MAXIMO_PRESENCA) || !(await Promise.all([ehJpeg(b.sala), ehJpeg(b.selfie)])).every(Boolean)) {
    await apagarObjetos([b.sala, b.selfie]).catch(() => {});
    throw new ErroDrive("As fotos não são válidas. Tire de novo.");
  }

  await prisma.$transaction(async (tx) => {
    // Uma turma inteira envia ao mesmo tempo: a trava evita pastas repetidas.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`drive:${turma.nucleoId}`}))`;
    if (await tx.presencaFoto.findUnique({ where: onde })) return;
    const raiz = await pastaDoSite(tx, turma.nucleoId, null, "Presença com foto");
    const daTurma = await pastaDoSite(tx, turma.nucleoId, raiz, nomeDeArquivo(turma.nome));
    const doDia = await pastaDoSite(tx, turma.nucleoId, daTurma, b.dia);
    const usados = (await tx.itemDrive.findMany({ where: { paiId: doDia, excluidoEm: null }, select: { nome: true } })).map((i) => i.nome);
    const criar = async (chave: string, tamanho: number, qual: string) => {
      const nome = nomeLivre(`${nomeDeArquivo(s.nome)} - ${qual}.jpg`, usados);
      return (await tx.itemDrive.create({ data: { nucleoId: turma.nucleoId, paiId: doDia, sistema: SISTEMA_PRESENCA, nome, chave, tamanho, mime: "image/jpeg", criadoPorId: userId, modificadoPorId: userId }, select: { id: true } })).id;
    };
    const salaId = await criar(b.sala, tamanhos[0]!, "sala");
    const selfieId = await criar(b.selfie, tamanhos[1]!, "selfie");
    await tx.presencaFoto.create({ data: { estudanteId: b.estudanteId, turmaId: b.turmaId, dia: b.dia, salaId, selfieId } });
    const data = dataDaFrequencia(b.dia);
    await tx.frequencia.upsert({
      where: { estudanteId_turmaId_data: { estudanteId: b.estudanteId, turmaId: b.turmaId, data } },
      update: { presente: true },
      create: { estudanteId: b.estudanteId, turmaId: b.turmaId, data, presente: true },
    });
  }, { timeout: 20_000, maxWait: 20_000 });
}

export const ETIQUETA_AGENDA = "agenda-presenca";

// Guardada por 1 hora para as consultas de 5 em 5 minutos não manterem o banco acordado o dia todo.
const agenda = unstable_cache(
  async () =>
    (await textoAtual()) ? prisma.turma.findMany({ where: { presencaFoto: true, arquivada: false }, select: { id: true, horarios: true, disciplinas: DADOS_DA_TURMA.disciplinas } }) : [],
  ["agenda-presenca"],
  { revalidate: 3600, tags: [ETIQUETA_AGENDA] }
);

export async function avisarTurmas(agora: Momento = noBrasil()) {
  const naHora = (await agenda()).filter((t) => estadoDaJanela(inicioNoDia(agora.semana, t.disciplinas, t.horarios), agora.minutos) === "aberta");
  if (naHora.length === 0) return 0;
  const texto = await textoAtual();
  if (!texto) return 0;
  let avisadas = 0;
  for (const { id } of naHora) {
    const turma = await prisma.turma.findFirst({
      where: { id, presencaFoto: true, arquivada: false, diasSemAula: { none: { dia: agora.dia } } },
      select: {
        ...DADOS_DA_TURMA,
        matriculas: {
          where: {
            status: "APROVADA",
            estudante: { arquivado: false, status: { notIn: ["DESISTENTE", "TRANSFERIDO"] }, autorizacoesFoto: { some: { textoId: texto.id, revogadaEm: null } }, presencasFoto: { none: { turmaId: id, dia: agora.dia } } },
          },
          select: { estudante: { select: { userId: true } } },
        },
      },
    });
    const inicio = turma && inicioNoDia(agora.semana, turma.disciplinas, turma.horarios);
    if (!turma || !inicio || estadoDaJanela(inicio, agora.minutos) !== "aberta") continue;
    // Só um pedido consegue reservar o aviso do dia; os outros param aqui.
    const { count } = await prisma.avisoPresenca.createMany({ data: { turmaId: id, dia: agora.dia }, skipDuplicates: true });
    if (count === 0) continue;
    const pessoas = turma.matriculas.map((m) => m.estudante.userId);
    if (pessoas.length === 0) continue;
    const mensagem = `Hora da presença! Tire sua foto até ${fimDaJanela(inicio)}.`;
    await prisma.notificacao.createMany({ data: pessoas.map((userId) => ({ userId, tipo: "PRESENCA", mensagem, link: "/aluno/presenca" })) });
    await enviarPush(pessoas, { titulo: "Hora da presença", texto: `Tire sua foto até ${fimDaJanela(inicio)}.`, link: "/aluno/presenca" }, (emMinutos(inicio) + JANELA_MIN - agora.minutos) * 60);
    avisadas++;
  }
  return avisadas;
}
