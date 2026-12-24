import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { nomeLivre } from "@/lib/drive";
import { SISTEMA_ESTUDANTES, SISTEMA_INSCRICOES } from "@/lib/drive-acesso";
import { apagarObjetos, driveLigado, guardarObjeto } from "@/lib/drive-armazem";
import { ehArquivo, lerCamposSemFormato } from "@/lib/formularios";
import { lerRespostas } from "@/lib/formularios-servidor";
import { acharEstudante, linhasDaResposta, nomeDoAnexo } from "@/lib/envio-drive";
import { dadosDaPessoa } from "@/lib/inscricoes";
import { nomeDeArquivo } from "@/lib/presenca";
import { prisma } from "@/lib/prisma";
import { pdfDaResposta } from "@/lib/resposta-pdf";

type Tx = Prisma.TransactionClient;

// Pastas que só o próprio site cria. A de cima de tudo é achada pela marca; as de dentro, pelo nome.
export async function pastaDoSite(tx: Tx, sistema: string, nucleoId: string, paiId: string | null, nome: string) {
  const onde = { nucleoId, paiId, pasta: true, sistema, excluidoEm: null };
  const existente = await tx.itemDrive.findFirst({ where: paiId ? { ...onde, nome } : onde, select: { id: true } });
  return existente?.id ?? novaPasta(tx, sistema, nucleoId, paiId, nome);
}

const nomesEm = async (tx: Tx, nucleoId: string, paiId: string | null) =>
  (await tx.itemDrive.findMany({ where: { nucleoId, paiId, excluidoEm: null }, select: { nome: true } })).map((i) => i.nome);

async function novaPasta(tx: Tx, sistema: string, nucleoId: string, paiId: string | null, nome: string, estudanteId?: string) {
  const data = { nucleoId, paiId, pasta: true, sistema, estudanteId, nome: nomeLivre(nome, await nomesEm(tx, nucleoId, paiId)) };
  return (await tx.itemDrive.create({ data, select: { id: true } })).id;
}

async function pastaDoEstudante(tx: Tx, nucleoId: string, e: { id: string; nome: string }) {
  const tem = await tx.itemDrive.findUnique({ where: { estudanteId: e.id }, select: { id: true, nucleoId: true } });
  if (tem?.nucleoId === nucleoId) return tem.id;
  // Mudou de núcleo: a pasta antiga fica com o núcleo de origem.
  if (tem) await tx.itemDrive.update({ where: { id: tem.id }, data: { estudanteId: null } });
  const raiz = await pastaDoSite(tx, SISTEMA_ESTUDANTES, nucleoId, null, "Estudantes");
  return novaPasta(tx, SISTEMA_ESTUDANTES, nucleoId, raiz, nomeDeArquivo(e.nome), e.id);
}

const travar = (tx: Tx, nucleoId: string) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`drive:${nucleoId}`}))`;
const apagarVazia = (tx: Tx, id: string) => tx.itemDrive.deleteMany({ where: { id, pasta: true, filhos: { none: {} } } });

// Guarda o envio na pasta da pessoa. Pode ser chamada de novo: depois da aprovação, leva tudo para a pasta do estudante.
export async function arquivarResposta(id: string) {
  const r = await prisma.formularioResposta.findUnique({ where: { id }, include: { formulario: true, itensDrive: { select: { id: true, nome: true, paiId: true } } } });
  if (!r) return;
  const f = r.formulario;
  const campos = lerCamposSemFormato(f.campos);
  const respostas = lerRespostas(r.respostas);
  const pessoa = dadosDaPessoa(campos, respostas);
  const marcar = { where: { id }, data: { arquivadaEm: new Date() } };

  const estudante = f.inscricao === "VOLUNTARIOS" ? null : await estudanteDaResposta(f.nucleoId, r.matriculaId, pessoa);
  if (!estudante && f.inscricao !== "ESTUDANTES") {
    await prisma.formularioResposta.update(marcar);
    return;
  }
  if (!(await driveLigado())) return; // Fica pendente e é guardada depois.

  const anexos = campos.flatMap((c) => {
    const a = respostas[c.id];
    return ehArquivo(a) ? [{ nome: nomeDoAnexo(c.label, a.mime), chave: a.chave, mime: a.mime, tamanho: a.tamanho }] : [];
  });
  let pdf: (typeof anexos)[number] | null = null;
  if (r.itensDrive.length === 0) {
    const corpo = await pdfDaResposta({ formulario: f.titulo, nome: pessoa.nome, quando: r.createdAt, linhas: linhasDaResposta(campos, respostas) });
    pdf = { nome: nomeDoAnexo(`Respostas - ${f.titulo}`, "application/pdf"), chave: `${f.nucleoId}/envios/${randomUUID()}`, mime: "application/pdf", tamanho: corpo.length };
    await guardarObjeto(pdf.chave, corpo, pdf.mime);
  }

  let usado = false;
  try {
    await prisma.$transaction(async (tx) => {
      await travar(tx, f.nucleoId);
      // A resposta pode ter sido apagada ou guardada por outro pedido enquanto o PDF era feito.
      const agora = await tx.formularioResposta.findUnique({ where: { id }, select: { itensDrive: { select: { id: true, nome: true, paiId: true } } } });
      if (!agora) return;
      const itens = agora.itensDrive;
      const sistema = estudante ? SISTEMA_ESTUDANTES : SISTEMA_INSCRICOES;
      const antes = itens[0]?.paiId ?? null;
      if (itens.length > 0 && !estudante) return void (await tx.formularioResposta.update(marcar));
      const destino = estudante
        ? await pastaDoEstudante(tx, f.nucleoId, estudante)
        : await novaPasta(tx, sistema, f.nucleoId, await pastaDoSite(tx, sistema, f.nucleoId, null, "Inscrições"), nomeDeArquivo(pessoa.nome));
      const usados = await nomesEm(tx, f.nucleoId, destino);
      const livre = (nome: string) => {
        const n = nomeLivre(nome, usados);
        usados.push(n);
        return n;
      };
      if (itens.length === 0 && pdf) {
        await tx.itemDrive.createMany({ data: [pdf, ...anexos].map((a) => ({ ...a, nome: livre(a.nome), nucleoId: f.nucleoId, paiId: destino, sistema, respostaId: id })) });
        usado = true;
      } else if (antes !== destino) {
        for (const i of itens) await tx.itemDrive.update({ where: { id: i.id }, data: { paiId: destino, sistema, nome: livre(i.nome) } });
        if (antes) await apagarVazia(tx, antes);
      }
      await tx.formularioResposta.update(marcar);
    }, { timeout: 20_000, maxWait: 20_000 });
  } finally {
    if (pdf && !usado) await apagarObjetos([pdf.chave]).catch(() => {});
  }
}

async function estudanteDaResposta(nucleoId: string, matriculaId: string | null, pessoa: ReturnType<typeof dadosDaPessoa>) {
  if (matriculaId) {
    const m = await prisma.matricula.findUnique({ where: { id: matriculaId }, select: { estudante: { select: { id: true, user: { select: { nome: true } } } } } });
    if (m) return { id: m.estudante.id, nome: m.estudante.user.nome };
  }
  const todos = await prisma.estudante.findMany({ where: { user: { nucleoId } }, select: { id: true, dataNascimento: true, user: { select: { nome: true, email: true } } } });
  return acharEstudante(todos.map((e) => ({ id: e.id, nome: e.user.nome, email: e.user.email, nascimento: e.dataNascimento?.toISOString().slice(0, 10) ?? "" })), pessoa);
}

// Um envio com problema não pode impedir os outros nem atrapalhar quem está usando o site.
export async function arquivarSemFalhar(ids: string[], limite = Infinity) {
  const fim = Date.now() + limite;
  for (const id of ids) {
    if (Date.now() > fim) return;
    await arquivarResposta(id).catch((e) => console.error("Drive: envio não guardado", (e as { code?: string }).code ?? (e as Error).name));
  }
}

// O que ficou para trás (envios antigos ou uma falha na hora) entra quando a coordenação abre o Drive.
export async function arquivarPendentes(nucleoId: string) {
  const r = await prisma.formularioResposta.findMany({ where: { arquivadaEm: null, formulario: { nucleoId } }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true } });
  await arquivarSemFalhar(r.map((x) => x.id), 6000);
}

// Tira do Drive os arquivos destas respostas, junto com as pastas que ficarem vazias. Devolve o que apagar do armazenamento.
export async function tirarDoDrive(tx: Tx, nucleoId: string, respostaIds: string[]) {
  await travar(tx, nucleoId);
  const itens = await tx.itemDrive.findMany({ where: { nucleoId, respostaId: { in: respostaIds } }, select: { id: true, chave: true, paiId: true } });
  await tx.itemDrive.deleteMany({ where: { id: { in: itens.map((i) => i.id) } } });
  for (const pai of new Set(itens.map((i) => i.paiId))) if (pai) await apagarVazia(tx, pai);
  return itens.flatMap((i) => i.chave ?? []);
}
