"use server";

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ErroDrive, LIMITE_REDE_DRIVE, LIMITE_ZIP, criaLaco, mesmoNome, nomeLivre, nomeValido, tamanhoLegivel } from "@/lib/drive";
import {
  PAPEIS_DO_DRIVE, arvoreDoDrive, exigirOrganizar, exigirPastaEditavel, exigirUsuarioDrive, registrar, usoDaRede, type UsuarioDrive,
} from "@/lib/drive-acesso";
import { apagarObjetos, chaveMini, copiarObjeto } from "@/lib/drive-armazem";

export type Resposta<T = undefined> = { ok: true; mensagem: string; dados: T } | { ok: false; mensagem: string };

async function fazer<T>(acao: (u: UsuarioDrive) => Promise<[string, T]>): Promise<Resposta<T>> {
  try {
    const [mensagem, dados] = await acao(await exigirUsuarioDrive());
    return { ok: true, mensagem, dados };
  } catch (e) {
    if (e instanceof ErroDrive) return { ok: false, mensagem: e.message };
    console.error("Drive:", e);
    return { ok: false, mensagem: "Não foi possível concluir. Tente de novo." };
  }
}

function idsValidos(ids: unknown): string[] {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 500 || ids.some((i) => typeof i !== "string")) throw new ErroDrive("Escolha até 500 itens.");
  return [...new Set(ids as string[])];
}

const soCoordenacao = (u: UsuarioDrive) => {
  if (!u.coordenacao) throw new ErroDrive("Só a coordenação pode fazer isso.");
};

const nomesEm = async (nucleoId: string, paiId: string | null, menos: string[] = []) =>
  (await prisma.itemDrive.findMany({ where: { nucleoId, paiId, excluidoEm: null, id: { notIn: menos } }, select: { nome: true } })).map((i) => i.nome);

const quantos = (n: number, um: string, varios: string) => (n === 1 ? um : `${n} ${varios}`);

export async function criarPastaDrive(paiId: string | null, nomeBruto: string) {
  return fazer(async (u) => {
    const nome = nomeValido(String(nomeBruto));
    exigirPastaEditavel(u, await arvoreDoDrive(u), paiId);
    if ((await nomesEm(u.nucleoId, paiId)).some((n) => mesmoNome(n, nome))) throw new ErroDrive("Já existe um item com esse nome aqui.");
    const p = await prisma.itemDrive.create({ data: { pasta: true, nome, paiId, nucleoId: u.nucleoId, criadoPorId: u.id, modificadoPorId: u.id } });
    await registrar(u, p.id, `criou a pasta “${nome}”`);
    return [`Pasta “${nome}” criada.`, undefined];
  });
}

export async function renomearDrive(id: string, nomeBruto: string) {
  return fazer(async (u) => {
    const nome = nomeValido(String(nomeBruto));
    const [no] = exigirOrganizar(u, await arvoreDoDrive(u), [id]);
    if ((await nomesEm(u.nucleoId, no.paiId, [id])).some((n) => mesmoNome(n, nome))) throw new ErroDrive("Já existe um item com esse nome aqui.");
    await prisma.itemDrive.update({ where: { id }, data: { nome, modificadoPorId: u.id } });
    await registrar(u, id, `renomeou “${no.nome}” para “${nome}”`);
    return ["Nome alterado.", undefined];
  });
}

export async function descreverDrive(id: string, texto: string) {
  return fazer(async (u) => {
    const no = (await arvoreDoDrive(u)).get(id);
    if (!no || no.nivel < 2) throw new ErroDrive("Você não pode mudar este item.");
    await prisma.itemDrive.update({ where: { id }, data: { descricao: String(texto).trim().slice(0, 2000) || null } });
    return ["Descrição salva.", undefined];
  });
}

export async function moverDrive(ids: string[], destinoId: string | null) {
  return fazer(async (u) => {
    const arvore = await arvoreDoDrive(u);
    const nos = exigirOrganizar(u, arvore, idsValidos(ids)).filter((n) => n.paiId !== destinoId);
    exigirPastaEditavel(u, arvore, destinoId);
    if (nos.length === 0) return ["Os itens já estão nesta pasta.", undefined];
    for (const n of nos) if (criaLaco(n.id, destinoId, (i) => arvore.get(i)?.paiId)) throw new ErroDrive("Uma pasta não pode ir para dentro dela mesma.");
    const destino = destinoId ? arvore.get(destinoId)!.nome : "Meu Drive";
    const usados = await nomesEm(u.nucleoId, destinoId);
    await prisma.$transaction(async (tx) => {
      // Trava as mudanças de pasta do núcleo, para dois envios simultâneos não criarem um laço.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`drive:${u.nucleoId}`}))`;
      if (destinoId) {
        const acima = await tx.$queryRaw<{ id: string }[]>`
          WITH RECURSIVE c AS (SELECT id, "paiId" FROM "ItemDrive" WHERE id = ${destinoId} UNION SELECT i.id, i."paiId" FROM "ItemDrive" i JOIN c ON i.id = c."paiId") SELECT id FROM c`;
        if (acima.some((a) => nos.some((n) => n.id === a.id))) throw new ErroDrive("Uma pasta não pode ir para dentro dela mesma.");
      }
      for (const n of nos) {
        const nome = nomeLivre(n.nome, usados);
        usados.push(nome);
        await tx.itemDrive.update({ where: { id: n.id }, data: { paiId: destinoId, nome } });
      }
    });
    await prisma.atividadeDrive.createMany({ data: nos.map((n) => ({ itemId: n.id, userId: u.id, nucleoId: u.nucleoId, texto: `moveu “${n.nome}” para “${destino}”` })) });
    return [`${quantos(nos.length, "Item movido", "itens movidos")} para “${destino}”.`, undefined];
  });
}

export async function copiarDrive(id: string) {
  return fazer(async (u) => {
    const arvore = await arvoreDoDrive(u);
    const no = arvore.get(id);
    if (!no || no.pasta) throw new ErroDrive("Só dá para copiar arquivos.");
    exigirPastaEditavel(u, arvore, no.paiId);
    const item = await prisma.itemDrive.findUniqueOrThrow({ where: { id } });
    if ((await usoDaRede()) + item.tamanho > LIMITE_REDE_DRIVE) throw new ErroDrive("O espaço do Drive acabou.");
    const chave = `${u.nucleoId}/${randomUUID()}`;
    await copiarObjeto(item.chave!, chave);
    if (item.miniatura) await copiarObjeto(chaveMini(item.chave!), chaveMini(chave));
    const nome = nomeLivre(`Cópia de ${item.nome}`.slice(0, 200), await nomesEm(u.nucleoId, no.paiId));
    const nova = await prisma.itemDrive.create({
      data: { nome, chave, mime: item.mime, tamanho: item.tamanho, miniatura: item.miniatura, paiId: no.paiId, nucleoId: u.nucleoId, criadoPorId: u.id, modificadoPorId: u.id },
    });
    await registrar(u, nova.id, `copiou “${item.nome}”`);
    return [`“${nome}” criada.`, undefined];
  });
}

export async function favoritarDrive(ids: string[], marcar: boolean) {
  return fazer(async (u) => {
    const arvore = await arvoreDoDrive(u);
    const meus = idsValidos(ids).filter((i) => arvore.has(i));
    if (marcar) await prisma.favoritoDrive.createMany({ data: meus.map((itemId) => ({ itemId, userId: u.id })), skipDuplicates: true });
    else await prisma.favoritoDrive.deleteMany({ where: { userId: u.id, itemId: { in: meus } } });
    return [marcar ? "Marcado com estrela." : "Estrela removida.", undefined];
  });
}

export async function mandarParaLixeira(ids: string[]) {
  return fazer(async (u) => {
    const nos = exigirOrganizar(u, await arvoreDoDrive(u), idsValidos(ids), true);
    await prisma.$transaction([
      prisma.itemDrive.updateMany({ where: { id: { in: nos.map((n) => n.id) } }, data: { excluidoEm: new Date(), excluidoPorId: u.id } }),
      prisma.atividadeDrive.createMany({ data: nos.map((n) => ({ itemId: n.id, userId: u.id, nucleoId: u.nucleoId, texto: `mandou “${n.nome}” para a lixeira` })) }),
    ]);
    return [`${quantos(nos.length, "Item movido", "itens movidos")} para a lixeira.${u.coordenacao ? "" : " A coordenação pode restaurar."}`, undefined];
  });
}

async function naLixeira(u: UsuarioDrive, ids: string[]) {
  soCoordenacao(u);
  const itens = await prisma.itemDrive.findMany({ where: { id: { in: ids }, nucleoId: u.nucleoId, excluidoEm: { not: null } } });
  if (itens.length !== ids.length) throw new ErroDrive("Um dos itens não está mais na lixeira.");
  return itens;
}

export async function restaurarDrive(ids: string[]) {
  return fazer(async (u) => {
    const itens = await naLixeira(u, idsValidos(ids));
    const arvore = await arvoreDoDrive(u);
    let soltos = 0;
    for (const i of itens) {
      // Se a pasta de origem também foi apagada, volta para o início do Drive.
      const volta = i.paiId === null || arvore.has(i.paiId);
      if (!volta && i.sistema) throw new ErroDrive("Restaure primeiro a pasta de onde esta foto saiu.");
      if (!volta) soltos++;
      const paiId = volta ? i.paiId : null;
      const nome = nomeLivre(i.nome, await nomesEm(u.nucleoId, paiId));
      await prisma.itemDrive.update({ where: { id: i.id }, data: { excluidoEm: null, excluidoPorId: null, paiId, nome } });
      await registrar(u, i.id, `restaurou “${i.nome}”`);
    }
    return [`${quantos(itens.length, "Item restaurado", "itens restaurados")}.${soltos ? " O que não tinha mais pasta de origem voltou para o Meu Drive." : ""}`, undefined];
  });
}

export async function apagarParaSempre(ids: string[]) {
  return fazer(async (u) => {
    const itens = await naLixeira(u, idsValidos(ids));
    const raizes = itens.map((i) => i.id);
    const chaves = await prisma.$queryRaw<{ chave: string }[]>`
      WITH RECURSIVE d AS (
        SELECT id, chave FROM "ItemDrive" WHERE id = ANY(${raizes})
        UNION SELECT i.id, i.chave FROM "ItemDrive" i JOIN d ON i."paiId" = d.id
      ) SELECT chave FROM d WHERE chave IS NOT NULL
      UNION SELECT v.chave FROM "VersaoDrive" v JOIN d ON v."itemId" = d.id`;
    await prisma.$transaction([
      prisma.itemDrive.deleteMany({ where: { id: { in: raizes }, nucleoId: u.nucleoId } }),
      prisma.atividadeDrive.createMany({ data: itens.map((n) => ({ itemId: n.id, userId: u.id, nucleoId: u.nucleoId, texto: `apagou “${n.nome}” para sempre` })) }),
    ]);
    await apagarObjetos(chaves.map((c) => c.chave)).catch((e) => console.error("Drive: limpeza", e));
    return [`${quantos(itens.length, "Item apagado", "itens apagados")} para sempre.`, undefined];
  });
}

export async function pastasDeDestino() {
  return fazer(async (u) => {
    const pastas = [...(await arvoreDoDrive(u)).values()].filter((n) => n.pasta && n.nivel >= 2);
    const lista: { id: string | null; nome: string; caminho: string[] }[] = pastas
      .map((p) => ({ id: p.id, nome: p.nome, caminho: p.caminho }))
      .sort((a, b) => [...a.caminho, a.nome].join("/").localeCompare([...b.caminho, b.nome].join("/"), "pt-BR"));
    if (u.coordenacao) lista.unshift({ id: null, nome: "Meu Drive", caminho: [] });
    return ["", lista];
  });
}

export async function arquivosParaBaixar(ids: string[]) {
  return fazer(async (u) => {
    const arvore = await arvoreDoDrive(u);
    const raizes = idsValidos(ids).map((i) => arvore.get(i));
    if (raizes.some((r) => !r)) throw new ErroDrive("Um dos itens não existe mais.");
    const filhos = new Map<string, string[]>();
    for (const n of arvore.values()) if (n.paiId) filhos.set(n.paiId, [...(filhos.get(n.paiId) ?? []), n.id]);
    const saida: { id: string; caminho: string }[] = [];
    const descer = (id: string, dentro: string, usados: string[]) => {
      const n = arvore.get(id)!;
      const nome = nomeLivre(n.nome, usados);
      usados.push(nome);
      if (!n.pasta) return void saida.push({ id, caminho: dentro + nome });
      const daqui: string[] = [];
      for (const f of filhos.get(id) ?? []) descer(f, `${dentro}${nome}/`, daqui);
    };
    const topo: string[] = [];
    for (const r of raizes) descer(r!.id, "", topo);
    if (saida.length === 0) throw new ErroDrive("Não há arquivos para baixar.");
    if (saida.length > 2000) throw new ErroDrive("São arquivos demais para baixar de uma vez. Escolha uma pasta menor.");
    const total = (await prisma.itemDrive.aggregate({ _sum: { tamanho: true }, where: { id: { in: saida.map((s) => s.id) } } }))._sum.tamanho ?? 0;
    if (total > LIMITE_ZIP) throw new ErroDrive(`A seleção tem ${tamanhoLegivel(total)}. Baixe até ${tamanhoLegivel(LIMITE_ZIP)} de cada vez.`);
    return ["", saida];
  });
}

export async function detalhesDrive(id: string) {
  return fazer(async (u) => {
    const no = (await arvoreDoDrive(u)).get(id);
    if (!no) throw new ErroDrive("Este item não existe mais.");
    const [item, versoes, atividades] = await Promise.all([
      prisma.itemDrive.findUniqueOrThrow({ where: { id } }),
      prisma.versaoDrive.findMany({ where: { itemId: id }, orderBy: { createdAt: "desc" } }),
      prisma.atividadeDrive.findMany({ where: { itemId: id, nucleoId: u.nucleoId }, orderBy: { createdAt: "desc" }, take: 40 }),
    ]);
    const pessoas = await prisma.user.findMany({
      where: { id: { in: [item.criadoPorId, item.modificadoPorId, ...versoes.map((v) => v.criadoPorId), ...atividades.map((a) => a.userId)].filter((x): x is string => !!x) } },
      select: { id: true, nome: true },
    });
    const nome = (p: string | null) => pessoas.find((x) => x.id === p)?.nome ?? "Alguém que saiu da equipe";
    return ["", {
      criadoPor: nome(item.criadoPorId),
      criadoEm: item.createdAt.toISOString(),
      modificadoPor: nome(item.modificadoPorId),
      versoes: versoes.map((v) => ({ id: v.id, tamanho: v.tamanho, quem: nome(v.criadoPorId), quando: v.createdAt.toISOString() })),
      atividades: atividades.map((a) => ({ id: a.id, texto: `${nome(a.userId)} ${a.texto}`, quando: a.createdAt.toISOString() })),
    }];
  });
}

export async function restaurarVersao(itemId: string, versaoId: string) {
  return fazer(async (u) => {
    const no = (await arvoreDoDrive(u)).get(itemId);
    if (!no || no.nivel < 2) throw new ErroDrive("Você não pode mudar este arquivo.");
    await prisma.$transaction(async (tx) => {
      const [item, versao] = await Promise.all([
        tx.itemDrive.findUniqueOrThrow({ where: { id: itemId } }),
        tx.versaoDrive.findFirst({ where: { id: versaoId, itemId } }),
      ]);
      if (!versao) throw new ErroDrive("Esta versão não existe mais.");
      await tx.versaoDrive.delete({ where: { id: versao.id } });
      await tx.itemDrive.update({
        where: { id: itemId },
        data: { chave: versao.chave, mime: versao.mime, tamanho: versao.tamanho, miniatura: versao.miniatura, modificadoEm: new Date(), modificadoPorId: u.id },
      });
      await tx.versaoDrive.create({
        data: { itemId, chave: item.chave!, mime: item.mime, tamanho: item.tamanho, miniatura: item.miniatura, criadoPorId: item.modificadoPorId, createdAt: item.modificadoEm },
      });
    });
    await registrar(u, itemId, `voltou “${no.nome}” para uma versão anterior`);
    return ["Versão restaurada. A que estava em uso continua guardada.", undefined];
  });
}

export async function partilhaDoItem(id: string) {
  return fazer(async (u) => {
    soCoordenacao(u);
    if (!(await arvoreDoDrive(u)).has(id)) throw new ErroDrive("Este item não existe mais.");
    const [equipe, atuais] = await Promise.all([
      prisma.user.findMany({
        where: { nucleoId: u.nucleoId, role: { in: PAPEIS_DO_DRIVE.filter((p) => p !== "COORDENACAO") } },
        select: { id: true, nome: true, role: true },
        orderBy: { nome: "asc" },
      }),
      prisma.compartilhamentoDrive.findMany({ where: { itemId: id } }),
    ]);
    return ["", {
      todos: atuais.find((a) => a.userId === null)?.papel ?? "",
      equipe: equipe.map((p) => ({ ...p, papel: atuais.find((a) => a.userId === p.id)?.papel ?? "" })),
    }];
  });
}

export async function compartilharDrive(id: string, todos: string, pessoas: { id: string; papel: string }[]) {
  return fazer(async (u) => {
    soCoordenacao(u);
    const no = (await arvoreDoDrive(u)).get(id);
    if (!no) throw new ErroDrive("Este item não existe mais.");
    if (no.sistema) throw new ErroDrive("O que é organizado pelo site não pode ser compartilhado.");
    const papelOk = (p: string) => p === "LEITOR" || p === "EDITOR";
    if ((todos && !papelOk(todos)) || pessoas.some((p) => !papelOk(p.papel))) throw new ErroDrive("Permissão inválida.");
    const daqui = await prisma.user.findMany({
      where: { id: { in: pessoas.map((p) => p.id) }, nucleoId: u.nucleoId, role: { in: PAPEIS_DO_DRIVE.filter((p) => p !== "COORDENACAO") } },
      select: { id: true },
    });
    const papeis = new Map(pessoas.map((p) => [p.id, p.papel]));
    if (daqui.length !== papeis.size) throw new ErroDrive("Só dá para compartilhar com a equipe deste núcleo.");
    const antes = await prisma.compartilhamentoDrive.findMany({ where: { itemId: id }, select: { userId: true } });
    const novos = daqui.filter((p) => !antes.some((a) => a.userId === p.id));
    await prisma.$transaction([
      prisma.compartilhamentoDrive.deleteMany({ where: { itemId: id } }),
      prisma.compartilhamentoDrive.createMany({
        data: [...(todos ? [{ itemId: id, userId: null, papel: todos }] : []), ...daqui.map((p) => ({ itemId: id, userId: p.id, papel: papeis.get(p.id)! }))],
      }),
      prisma.notificacao.createMany({
        data: novos.map((p) => ({ userId: p.id, tipo: "DRIVE", mensagem: `${u.nome} compartilhou “${no.nome}” com você no Drive.`, link: no.pasta ? `/gestao/drive?pasta=${id}` : `/gestao/drive?arquivo=${id}` })),
      }),
    ]);
    await registrar(u, id, todos || daqui.length ? `mudou o compartilhamento de “${no.nome}”` : `deixou de compartilhar “${no.nome}”`);
    return ["Compartilhamento salvo.", undefined];
  });
}
