import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ErroDrive, LIMITE_REDE_DRIVE, TAMANHO_MAXIMO_DRIVE, mesmoNome, nomeLivre, nomeValido, tamanhoLegivel } from "@/lib/drive";
import { arvoreDoDrive, exigirPastaEditavel, registrar, usoDaRede, type UsuarioDrive } from "@/lib/drive-acesso";
import { apagarObjetos, chaveMini, enderecoDeEnvio, tamanhoReal } from "@/lib/drive-armazem";

// O bilhete liga o arquivo enviado a quem pediu o envio: sem ele, ninguém
// consegue registrar como seu um arquivo que não enviou.
type Bilhete = { chave: string; paiId: string | null; nome: string; mime: string; userId: string; substituir: string | null; ate: number };

const assinar = (corpo: string) => createHmac("sha256", `drive:${process.env.AUTH_SECRET}`).update(corpo).digest("base64url");

export function emitirBilhete(b: Bilhete) {
  const corpo = Buffer.from(JSON.stringify(b)).toString("base64url");
  return `${corpo}.${assinar(corpo)}`;
}

export function lerBilhete(texto: string, userId: string, agora = Date.now()): Bilhete {
  const [corpo = "", marca = ""] = texto.split(".");
  const certa = Buffer.from(assinar(corpo));
  const dada = Buffer.from(marca);
  if (certa.length !== dada.length || !timingSafeEqual(certa, dada)) throw new ErroDrive("Envio inválido.");
  const b = JSON.parse(Buffer.from(corpo, "base64url").toString()) as Bilhete;
  if (b.userId !== userId) throw new ErroDrive("Envio inválido.");
  if (b.ate < agora) throw new ErroDrive("O envio demorou demais. Tente de novo.");
  return b;
}

const vizinhos = (nucleoId: string, paiId: string | null) =>
  prisma.itemDrive.findMany({ where: { nucleoId, paiId, excluidoEm: null }, select: { id: true, nome: true, pasta: true } });

const MIME = /^[\w.+-]+\/[\w.+-]+$/;

export async function prepararEnvioDrive(
  u: UsuarioDrive,
  p: { paiId: string | null; nome: string; tamanho: number; mime: string; substituir?: string | null; manterOsDois?: boolean }
) {
  const nome = nomeValido(p.nome);
  if (!(p.tamanho > 0)) throw new ErroDrive("O arquivo está vazio.");
  if (p.tamanho > TAMANHO_MAXIMO_DRIVE) throw new ErroDrive(`O arquivo passa do limite de ${tamanhoLegivel(TAMANHO_MAXIMO_DRIVE)}.`);
  const arvore = await arvoreDoDrive(u);
  const alvo = p.substituir ? arvore.get(p.substituir) : null;
  if (p.substituir && (!alvo || alvo.pasta)) throw new ErroDrive("O arquivo que seria substituído não existe mais.");
  const paiId = alvo ? alvo.paiId : p.paiId;
  if (alvo ? alvo.nivel < 2 : true) exigirPastaEditavel(u, arvore, paiId);

  if (!alvo && !p.manterOsDois) {
    const igual = (await vizinhos(u.nucleoId, paiId)).find((v) => mesmoNome(v.nome, nome));
    if (igual) return { conflito: { id: igual.id, pasta: igual.pasta } };
  }
  if ((await usoDaRede()) + p.tamanho > LIMITE_REDE_DRIVE) throw new ErroDrive("O espaço do Drive acabou. Esvazie a lixeira ou apague arquivos grandes.");

  const mime = MIME.test(p.mime) ? p.mime.toLowerCase() : "application/octet-stream";
  const chave = `${u.nucleoId}/${randomUUID()}`;
  const [url, urlMini] = await Promise.all([
    enderecoDeEnvio(chave, mime),
    mime.startsWith("image/") ? enderecoDeEnvio(chaveMini(chave), "image/webp") : null,
  ]);
  return { url, urlMini, mime, bilhete: emitirBilhete({ chave, paiId, nome, mime, userId: u.id, substituir: alvo?.id ?? null, ate: Date.now() + 2 * 3600_000 }) };
}

export async function concluirEnvioDrive(u: UsuarioDrive, texto: string) {
  const b = lerBilhete(texto, u.id);
  const [tamanho, mini, repetido, repetidaVersao, arvore] = await Promise.all([
    tamanhoReal(b.chave),
    b.mime.startsWith("image/") ? tamanhoReal(chaveMini(b.chave)) : null,
    prisma.itemDrive.findUnique({ where: { chave: b.chave }, select: { id: true } }),
    prisma.versaoDrive.findUnique({ where: { chave: b.chave }, select: { itemId: true } }),
    arvoreDoDrive(u),
  ]);
  if (repetido || repetidaVersao) return { id: repetido?.id ?? repetidaVersao!.itemId };
  if (!tamanho) throw new ErroDrive("O arquivo não chegou inteiro. Tente de novo.");
  try {
    if (tamanho > TAMANHO_MAXIMO_DRIVE) throw new ErroDrive("O arquivo passa do tamanho permitido.");
    if ((await usoDaRede()) + tamanho > LIMITE_REDE_DRIVE) throw new ErroDrive("O espaço do Drive acabou.");
    const dados = { chave: b.chave, mime: b.mime, tamanho, miniatura: !!mini && mini < 300_000, modificadoPorId: u.id, modificadoEm: new Date() };
    if (b.substituir) {
      const alvo = arvore.get(b.substituir);
      if (!alvo || alvo.pasta || alvo.nivel < 2) throw new ErroDrive("Você não pode mais substituir este arquivo.");
      await prisma.$transaction(async (tx) => {
        const atual = await tx.itemDrive.findUniqueOrThrow({ where: { id: alvo.id } });
        await tx.itemDrive.update({ where: { id: alvo.id }, data: dados });
        await tx.versaoDrive.create({
          data: { itemId: alvo.id, chave: atual.chave!, mime: atual.mime, tamanho: atual.tamanho, miniatura: atual.miniatura, criadoPorId: atual.modificadoPorId, createdAt: atual.modificadoEm },
        });
      });
      await registrar(u, alvo.id, `enviou uma nova versão de “${alvo.nome}”`);
      return { id: alvo.id };
    }
    exigirPastaEditavel(u, arvore, b.paiId);
    const nome = nomeLivre(b.nome, (await vizinhos(u.nucleoId, b.paiId)).map((v) => v.nome));
    const novo = await prisma.itemDrive.create({ data: { ...dados, nome, paiId: b.paiId, nucleoId: u.nucleoId, criadoPorId: u.id } });
    await registrar(u, novo.id, `enviou “${nome}”`);
    return { id: novo.id };
  } catch (e) {
    if (e instanceof ErroDrive) await apagarObjetos([b.chave]).catch(() => {});
    throw e;
  }
}

// Envio de pasta inteira: cria o caminho que faltar e devolve a pasta final.
export async function garantirCaminho(u: UsuarioDrive, paiId: string | null, partes: string[]) {
  if (partes.length > 30) throw new ErroDrive("A pasta tem níveis demais.");
  exigirPastaEditavel(u, await arvoreDoDrive(u), paiId);
  let atual = paiId;
  for (const parte of partes) {
    const nome = nomeValido(parte);
    const lista = await vizinhos(u.nucleoId, atual);
    const pasta = lista.find((v) => v.pasta && mesmoNome(v.nome, nome));
    if (pasta) {
      atual = pasta.id;
      continue;
    }
    const nova = await prisma.itemDrive.create({
      data: { pasta: true, nome: nomeLivre(nome, lista.map((v) => v.nome)), paiId: atual, nucleoId: u.nucleoId, criadoPorId: u.id, modificadoPorId: u.id },
    });
    await registrar(u, nova.id, `criou a pasta “${nova.nome}”`);
    atual = nova.id;
  }
  return { id: atual };
}
