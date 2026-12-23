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
  ETIQUETA_AGENDA, FOLGA_ENVIO_MIN, TAMANHO_MAXIMO_PRESENCA, dataDaFrequencia, estadoDaJanela, noBrasil, nomeDeArquivo, nomeDoPeriodo, periodosDoDia, type Momento,
} from "@/lib/presenca";
import { enviarPush } from "@/lib/push";

export const textoAtual = () => prisma.textoAutorizacao.findFirst({ orderBy: { createdAt: "desc" } });

const DADOS_DA_TURMA = {
  id: true, nome: true, nucleoId: true, horarios: true, presencaFoto: true,
  disciplinas: { select: { diaSemana: true, horaInicio: true, horaFim: true } },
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

  const turmaIds = estudante.matriculas.map((m) => m.turma.id);
  const [semAula, autorizacao, fotos, frequencias] = await Promise.all([
    prisma.diaSemAula.findMany({ where: { dia: agora.dia, turmaId: { in: turmaIds } } }),
    prisma.autorizacaoFoto.findUnique({ where: { estudanteId_textoId: { estudanteId: estudante.id, textoId: texto.id } } }),
    prisma.presencaFoto.findMany({ where: { estudanteId: estudante.id, dia: agora.dia, turmaId: { in: turmaIds } }, select: { turmaId: true, periodo: true } }),
    prisma.frequencia.findMany({ where: { estudanteId: estudante.id, data: dataDaFrequencia(agora.dia), turmaId: { in: turmaIds }, presente: true }, select: { turmaId: true, periodo: true } }),
  ]);
  const deHoje = estudante.matriculas
    .flatMap(({ turma }) =>
      (semAula.some((x) => x.turmaId === turma.id) ? [] : periodosDoDia(agora.semana, turma.disciplinas, turma.horarios)).map((p) => {
        const meu = (r: { turmaId: string; periodo: string }) => r.turmaId === turma.id && r.periodo === p.id;
        return { ...p, turma, estado: estadoDaJanela(p, agora.minutos), comFoto: fotos.some(meu), feita: fotos.some(meu) || frequencias.some(meu) };
      })
    )
    .sort((x, y) => x.inicio.localeCompare(y.inicio));
  // Primeiro o que dá para registrar agora, depois o próximo, por fim o último que passou.
  const atual = deHoje.find((p) => p.estado === "aberta" && !p.feita) ?? deHoje.find((p) => p.estado === "antes" && !p.feita) ?? deHoje.at(-1) ?? null;
  const turma = atual?.turma ?? estudante.matriculas[0].turma;
  return {
    estudanteId: estudante.id, nome: estudante.user.nome, turma: { id: turma.id, nome: turma.nome, nucleoId: turma.nucleoId },
    texto: { id: texto.id, texto: texto.texto }, autorizado: !!autorizacao && !autorizacao.revogadaEm, agora,
    atual: atual && { id: atual.id, nome: atual.nome, inicio: atual.inicio, fim: atual.fim, estado: atual.estado, feita: atual.feita, comFoto: atual.comFoto },
    periodos: deHoje.map(({ id, nome, inicio, fim, estado, feita, turma: t }) => ({ chave: `${t.id}-${id}`, nome, inicio, fim, estado, feita })),
  };
}

type Bilhete = { userId: string; estudanteId: string; turmaId: string; dia: string; periodo: string; foto: string; ate: number };

export async function prepararPresenca(userId: string) {
  const s = await situacaoDoEstudante(userId);
  if (!s) throw new ErroDrive("A presença com foto não está disponível para você.");
  if (!s.autorizado) throw new ErroDrive("Falta autorizar o uso das fotos.");
  const atual = s.atual;
  if (atual?.feita) throw new ErroDrive(`Sua presença da ${atual.nome} já foi registrada.`);
  if (atual?.estado !== "aberta") throw new ErroDrive("A presença não está aberta agora. Fale com a coordenação.");
  if (!(await driveLigado()) || (await usoDaRede()) + TAMANHO_MAXIMO_PRESENCA > LIMITE_REDE_DRIVE) throw new ErroDrive("Não foi possível guardar a foto agora. Fale com a coordenação para marcar sua presença.");

  const foto = `${s.turma.nucleoId}/presenca/${randomUUID()}`;
  const restante = emMinutos(atual.fim) + FOLGA_ENVIO_MIN - s.agora.minutos;
  const bilhete: Bilhete = { userId, estudanteId: s.estudanteId, turmaId: s.turma.id, dia: s.agora.dia, periodo: atual.id, foto, ate: Date.now() + restante * 60_000 };
  return { url: await enderecoDeEnvio(foto, "image/jpeg"), bilhete: selar("presenca", bilhete) };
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
  if (!b?.foto || !b.periodo || b.userId !== userId) throw new ErroDrive("Envio inválido.");
  const onde = { estudanteId_turmaId_dia_periodo: { estudanteId: b.estudanteId, turmaId: b.turmaId, dia: b.dia, periodo: b.periodo } };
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

  const tamanho = await tamanhoReal(b.foto);
  if (!tamanho) throw new ErroDrive("A foto não chegou inteira. Tente de novo.");
  if (tamanho > TAMANHO_MAXIMO_PRESENCA || !(await ehJpeg(b.foto))) {
    await apagarObjetos([b.foto]).catch(() => {});
    throw new ErroDrive("A foto não é válida. Tire de novo.");
  }

  await prisma.$transaction(async (tx) => {
    // Uma turma inteira envia ao mesmo tempo: a trava evita pastas repetidas.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`drive:${turma.nucleoId}`}))`;
    if (await tx.presencaFoto.findUnique({ where: onde })) return;
    const raiz = await pastaDoSite(tx, turma.nucleoId, null, "Presença com foto");
    const daTurma = await pastaDoSite(tx, turma.nucleoId, raiz, nomeDeArquivo(turma.nome));
    const doDia = await pastaDoSite(tx, turma.nucleoId, daTurma, b.dia);
    const usados = (await tx.itemDrive.findMany({ where: { paiId: doDia, excluidoEm: null }, select: { nome: true } })).map((i) => i.nome);
    const nome = nomeLivre(`${nomeDeArquivo(s.nome)} - ${nomeDoPeriodo(b.periodo)}.jpg`, usados);
    // Sala e selfie já chegam juntas em uma imagem só; "selfie" separada existe apenas nos registros antigos.
    const { id: salaId } = await tx.itemDrive.create({ data: { nucleoId: turma.nucleoId, paiId: doDia, sistema: SISTEMA_PRESENCA, nome, chave: b.foto, tamanho, mime: "image/jpeg", criadoPorId: userId, modificadoPorId: userId }, select: { id: true } });
    await tx.presencaFoto.create({ data: { estudanteId: b.estudanteId, turmaId: b.turmaId, dia: b.dia, periodo: b.periodo, salaId } });
    const data = dataDaFrequencia(b.dia);
    await tx.frequencia.upsert({
      where: { estudanteId_turmaId_data_periodo: { estudanteId: b.estudanteId, turmaId: b.turmaId, data, periodo: b.periodo } },
      update: { presente: true },
      create: { estudanteId: b.estudanteId, turmaId: b.turmaId, data, periodo: b.periodo, presente: true },
    });
  }, { timeout: 20_000, maxWait: 20_000 });
}

// Guardada por 1 hora para as consultas de 5 em 5 minutos não manterem o banco acordado o dia todo.
const agenda = unstable_cache(
  async () =>
    (await textoAtual()) ? prisma.turma.findMany({ where: { presencaFoto: true, arquivada: false }, select: { id: true, horarios: true, disciplinas: DADOS_DA_TURMA.disciplinas } }) : [],
  ["agenda-presenca-v3"],
  { revalidate: 3600, tags: [ETIQUETA_AGENDA] }
);

const abertoAgora = (t: { disciplinas: { diaSemana: string; horaInicio: string; horaFim: string }[]; horarios: unknown }, agora: Momento) =>
  periodosDoDia(agora.semana, t.disciplinas, t.horarios).find((p) => estadoDaJanela(p, agora.minutos) === "aberta");

export async function avisarTurmas(agora: Momento = noBrasil()) {
  const naHora = (await agenda()).filter((t) => abertoAgora(t, agora));
  if (naHora.length === 0) return 0;
  const texto = await textoAtual();
  if (!texto) return 0;
  let avisadas = 0;
  for (const { id } of naHora) {
    const turma = await prisma.turma.findFirst({ where: { id, presencaFoto: true, arquivada: false, diasSemAula: { none: { dia: agora.dia } } }, select: DADOS_DA_TURMA });
    const p = turma && abertoAgora(turma, agora);
    if (!p) continue;
    // Só um pedido consegue reservar o aviso do período; os outros param aqui.
    const { count } = await prisma.avisoPresenca.createMany({ data: { turmaId: id, dia: agora.dia, periodo: p.id }, skipDuplicates: true });
    if (count === 0) continue;
    const alunos = await prisma.estudante.findMany({
      where: {
        arquivado: false, status: { notIn: ["DESISTENTE", "TRANSFERIDO"] },
        matriculas: { some: { turmaId: id, status: "APROVADA" } },
        autorizacoesFoto: { some: { textoId: texto.id, revogadaEm: null } },
        presencasFoto: { none: { turmaId: id, dia: agora.dia, periodo: p.id } },
        frequencias: { none: { turmaId: id, data: dataDaFrequencia(agora.dia), periodo: p.id, presente: true } },
      },
      select: { userId: true },
    });
    const pessoas = alunos.map((x) => x.userId);
    if (pessoas.length === 0) continue;
    const mensagem = `Presença da ${p.nome} aberta! Tire sua foto até ${p.fim}.`;
    await prisma.notificacao.createMany({ data: pessoas.map((userId) => ({ userId, tipo: "PRESENCA", mensagem, link: "/aluno/presenca" })) });
    await enviarPush(pessoas, { titulo: `Presença da ${p.nome}`, texto: `Tire sua foto até ${p.fim}.`, link: "/aluno/presenca" }, Math.max(60, (emMinutos(p.fim) - agora.minutos) * 60));
    avisadas++;
  }
  return avisadas;
}
