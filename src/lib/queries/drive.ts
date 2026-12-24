import { prisma } from "@/lib/prisma";
import type { ItemDrive } from "@/generated/prisma/client";
import { semAcento, type ItemVisto, type Vista } from "@/lib/drive";
import { SISTEMA_PRESENCA, arvoreDoDrive, nivelNaPasta, usoDaRede, usoDoNucleo, type NoDrive, type UsuarioDrive } from "@/lib/drive-acesso";

const LIMITE = 500;

export async function verDrive(u: UsuarioDrive, vista: Vista, pastaId: string | null, busca: string, arquivoId: string | null) {
  const arvore = await arvoreDoDrive(u);
  const pasta = pastaId ? (arvore.get(pastaId)?.pasta ? arvore.get(pastaId)! : undefined) : null;
  const nos = [...arvore.values()];

  let linhas: ItemDrive[] = [];
  const buscar = (ids: string[], ordem: "nome" | "recentes" = "nome") =>
    prisma.itemDrive.findMany({ where: { id: { in: ids } }, orderBy: ordem === "nome" ? { nome: "asc" } : { modificadoEm: "desc" }, take: LIMITE });

  if (pasta === undefined || vista === "atividade") linhas = [];
  else if (busca) {
    const termo = semAcento(busca);
    linhas = await buscar(nos.filter((n) => semAcento(n.nome).includes(termo)).slice(0, LIMITE).map((n) => n.id));
  } else if (pasta || vista === "meu") linhas = await buscar(nos.filter((n) => n.paiId === (pasta?.id ?? null)).map((n) => n.id));
  else if (vista === "compartilhados") {
    const c = await prisma.compartilhamentoDrive.findMany({
      where: { item: { nucleoId: u.nucleoId }, ...(u.coordenacao ? {} : { OR: [{ userId: u.id }, { userId: null }] }) },
      select: { itemId: true },
    });
    const doSite = u.psicossocial ? nos.filter((n) => n.sistema === SISTEMA_PRESENCA && !n.paiId).map((n) => n.id) : [];
    linhas = await buscar([...new Set([...doSite, ...c.map((x) => x.itemId)])].filter((i) => arvore.has(i)));
  } else if (vista === "recentes") linhas = (await buscar(nos.filter((n) => !n.pasta).map((n) => n.id), "recentes")).slice(0, 60);
  else if (vista === "favoritos") {
    const f = await prisma.favoritoDrive.findMany({ where: { userId: u.id }, select: { itemId: true } });
    linhas = await buscar(f.map((x) => x.itemId).filter((i) => arvore.has(i)));
  } else if (vista === "lixeira" && u.coordenacao) {
    linhas = await prisma.itemDrive.findMany({ where: { nucleoId: u.nucleoId, excluidoEm: { not: null } }, orderBy: { excluidoEm: "desc" }, take: LIMITE });
  }

  // Link direto para um arquivo: abre a visualização se a pessoa tiver acesso.
  const direto = arquivoId && arvore.has(arquivoId) ? await prisma.itemDrive.findUnique({ where: { id: arquivoId } }) : null;
  const todas = direto ? [...linhas, direto] : linhas;
  const ids = todas.map((l) => l.id);
  const atividades =
    vista === "atividade" && u.coordenacao ? await prisma.atividadeDrive.findMany({ where: { nucleoId: u.nucleoId }, orderBy: { createdAt: "desc" }, take: 100 }) : [];

  const [pessoas, favoritos, partilhas, usoAqui, usoTotal] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: [...todas.map((l) => l.modificadoPorId), ...atividades.map((a) => a.userId)].filter((x): x is string => !!x) } },
      select: { id: true, nome: true },
    }),
    prisma.favoritoDrive.findMany({ where: { userId: u.id, itemId: { in: ids } }, select: { itemId: true } }),
    prisma.compartilhamentoDrive.findMany({ where: { itemId: { in: ids } }, select: { itemId: true } }),
    u.coordenacao ? usoDoNucleo(u.nucleoId) : 0,
    u.coordenacao ? usoDaRede() : 0,
  ]);
  const nomes = new Map(pessoas.map((p) => [p.id, p.nome]));
  const estrela = new Set(favoritos.map((f) => f.itemId));
  const dividido = new Set(partilhas.map((p) => p.itemId));

  const mostrar = (l: ItemDrive): ItemVisto => {
    const no: NoDrive | undefined = arvore.get(l.id);
    return {
      id: l.id, paiId: l.paiId, pasta: l.pasta, nome: l.nome, descricao: l.descricao, mime: l.mime, tamanho: l.tamanho, miniatura: l.miniatura,
      favorito: estrela.has(l.id),
      compartilhado: dividido.has(l.id),
      nivel: no?.nivel ?? 0,
      podeOrganizar: !l.sistema && nivelNaPasta(u, arvore, l.paiId) >= 2,
      sistema: !!l.sistema,
      podeApagar: l.sistema ? l.sistema === SISTEMA_PRESENCA && u.coordenacao && l.paiId !== null : nivelNaPasta(u, arvore, l.paiId) >= 2,
      modificadoEm: (l.excluidoEm ?? l.modificadoEm).toISOString(),
      autor: (l.modificadoPorId && nomes.get(l.modificadoPorId)) || null,
      caminho: no?.caminho ?? [],
      naLixeira: l.excluidoEm !== null,
    };
  };

  const trilha: { id: string; nome: string }[] = [];
  for (let n = pasta ?? undefined; n; n = n.paiId ? arvore.get(n.paiId) : undefined) trilha.unshift({ id: n.id, nome: n.nome });

  return {
    itens: linhas.map(mostrar).sort((a, b) => (vista === "recentes" || vista === "lixeira" ? 0 : Number(b.pasta) - Number(a.pasta) || a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }))),
    direto: direto && !direto.pasta ? mostrar(direto) : null,
    trilha,
    pastaSumiu: pasta === undefined,
    podeEnviar: pasta !== undefined && !pasta?.sistema && !busca && (pasta ? pasta.nivel >= 2 : vista === "meu" && u.coordenacao),
    atividades: atividades.map((a) => ({ id: a.id, texto: `${nomes.get(a.userId) ?? "Alguém que saiu da equipe"} ${a.texto}`, quando: a.createdAt.toISOString() })),
    uso: u.coordenacao ? { nucleo: usoAqui, rede: usoTotal } : null,
  };
}
export type DadosDrive = Awaited<ReturnType<typeof verDrive>>;
