import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ErroDrive, NIVEL } from "@/lib/drive";

export const PAPEIS_DO_DRIVE = ["COORDENACAO", "PROFESSOR", "APOIO_PSICOSSOCIAL", "APOIO_PEDAGOGICO", "MONITOR"] as const;
export type UsuarioDrive = { id: string; nome: string; nucleoId: string; coordenacao: boolean; psicossocial: boolean };

// Marca das pastas e fotos de presença, que só o próprio site preenche.
export const SISTEMA_PRESENCA = "PRESENCA";
// Envios dos formulários: só a coordenação vê, e só o site mexe.
export const SISTEMA_ESTUDANTES = "ESTUDANTES";
export const SISTEMA_INSCRICOES = "INSCRICOES";

// Só a equipe do próprio núcleo. O admin geral não entra no Drive dos núcleos.
export async function usuarioDoDrive(): Promise<UsuarioDrive | null> {
  const u = (await auth())?.user;
  if (!u?.nucleoId || u.precisaTrocarSenha || !(PAPEIS_DO_DRIVE as readonly string[]).includes(u.role)) return null;
  return { id: u.id, nome: u.name ?? "", nucleoId: u.nucleoId, coordenacao: u.role === "COORDENACAO", psicossocial: u.role === "APOIO_PSICOSSOCIAL" };
}

export async function exigirUsuarioDrive() {
  const u = await usuarioDoDrive();
  if (!u) throw new ErroDrive("Entre de novo para usar o Drive.");
  return u;
}

export type NoDrive = { id: string; paiId: string | null; nome: string; pasta: boolean; nivel: number; caminho: string[]; sistema: string | null };

// Tudo o que a pessoa enxerga fora da lixeira, com o nível de acesso já herdado das pastas.
export async function arvoreDoDrive(u: UsuarioDrive): Promise<Map<string, NoDrive>> {
  const base = u.coordenacao ? NIVEL.COORDENACAO : NIVEL.NENHUM;
  const nos = await prisma.$queryRaw<NoDrive[]>`
    WITH RECURSIVE partilha AS (
      SELECT "itemId", max(CASE papel WHEN 'EDITOR' THEN 2 ELSE 1 END)::int AS n
      FROM "CompartilhamentoDrive" WHERE "userId" = ${u.id} OR "userId" IS NULL GROUP BY 1
      UNION ALL
      SELECT id, 1 FROM "ItemDrive" WHERE ${u.psicossocial} AND "nucleoId" = ${u.nucleoId} AND sistema = ${SISTEMA_PRESENCA} AND "paiId" IS NULL
    ), viva AS (
      SELECT i.id, i."paiId", i.nome, i.pasta, i.sistema, GREATEST(${base}::int, COALESCE(p.n, 0)) AS nivel, ARRAY[]::text[] AS caminho
      FROM "ItemDrive" i LEFT JOIN partilha p ON p."itemId" = i.id
      WHERE i."nucleoId" = ${u.nucleoId} AND i."paiId" IS NULL AND i."excluidoEm" IS NULL
      UNION ALL
      SELECT i.id, i."paiId", i.nome, i.pasta, i.sistema, GREATEST(v.nivel, COALESCE(p.n, 0)),
        CASE WHEN v.nivel > 0 THEN v.caminho || v.nome ELSE v.caminho END
      FROM viva v JOIN "ItemDrive" i ON i."paiId" = v.id LEFT JOIN partilha p ON p."itemId" = i.id
      WHERE i."excluidoEm" IS NULL
    )
    SELECT * FROM viva WHERE nivel > 0`;
  return new Map(nos.map((n) => [n.id, n]));
}

// Versão leve, para abrir um arquivo só: sobe pelas pastas em vez de ler tudo.
export async function podeAbrir(u: UsuarioDrive, id: string): Promise<boolean> {
  const cadeia = await prisma.$queryRaw<{ id: string; lixeira: boolean; sistema: string | null }[]>`
    WITH RECURSIVE c AS (
      SELECT id, "paiId", sistema, "excluidoEm" IS NOT NULL AS lixeira FROM "ItemDrive" WHERE id = ${id} AND "nucleoId" = ${u.nucleoId}
      UNION ALL
      SELECT i.id, i."paiId", i.sistema, i."excluidoEm" IS NOT NULL FROM "ItemDrive" i JOIN c ON i.id = c."paiId"
    ) SELECT id, lixeira, sistema FROM c`;
  if (cadeia.length === 0) return false;
  if (u.coordenacao) return true;
  if (cadeia.some((c) => c.lixeira)) return false;
  if (u.psicossocial && cadeia[0].sistema === SISTEMA_PRESENCA) return true;
  const n = await prisma.compartilhamentoDrive.count({
    where: { itemId: { in: cadeia.map((c) => c.id) }, OR: [{ userId: u.id }, { userId: null }] },
  });
  return n > 0;
}

export const nivelNaPasta = (u: UsuarioDrive, arvore: Map<string, NoDrive>, pastaId: string | null) =>
  pastaId === null ? (u.coordenacao ? NIVEL.COORDENACAO : NIVEL.NENHUM) : (arvore.get(pastaId)?.nivel ?? NIVEL.NENHUM);

export function exigirPastaEditavel(u: UsuarioDrive, arvore: Map<string, NoDrive>, pastaId: string | null) {
  if (pastaId !== null && !arvore.get(pastaId)?.pasta) throw new ErroDrive("Esta pasta não existe mais.");
  if (pastaId !== null && arvore.get(pastaId)?.sistema) throw new ErroDrive("Esta pasta é preenchida só pelo site.");
  if (nivelNaPasta(u, arvore, pastaId) < NIVEL.EDITOR) throw new ErroDrive("Você não pode mudar os arquivos desta pasta.");
}

export function exigirOrganizar(u: UsuarioDrive, arvore: Map<string, NoDrive>, ids: string[], paraLixeira = false) {
  return [...new Set(ids)].map((id) => {
    const no = arvore.get(id);
    if (!no) throw new ErroDrive("Um dos itens não existe mais.");
    if (nivelNaPasta(u, arvore, no.paiId) < NIVEL.EDITOR) throw new ErroDrive(`Você não pode mudar “${no.nome}”.`);
    // A coordenação pode apagar uma foto, por exemplo a pedido do estudante; o resto fica como está.
    if (no.sistema && no.sistema !== SISTEMA_PRESENCA) throw new ErroDrive("Os envios dos formulários são organizados só pelo site. Para apagar um envio, apague a resposta no formulário.");
    if (no.sistema && !(paraLixeira && u.coordenacao && no.paiId)) throw new ErroDrive("As fotos de presença são organizadas só pelo site.");
    return no;
  });
}

export const registrar = (u: UsuarioDrive, itemId: string, texto: string) =>
  prisma.atividadeDrive.create({ data: { itemId, texto, userId: u.id, nucleoId: u.nucleoId } });

export async function usoDaRede() {
  const [i, v] = await Promise.all([
    prisma.itemDrive.aggregate({ _sum: { tamanho: true } }),
    prisma.versaoDrive.aggregate({ _sum: { tamanho: true } }),
  ]);
  return (i._sum.tamanho ?? 0) + (v._sum.tamanho ?? 0);
}

export async function usoDoNucleo(nucleoId: string) {
  const [i, v] = await Promise.all([
    prisma.itemDrive.aggregate({ _sum: { tamanho: true }, where: { nucleoId } }),
    prisma.versaoDrive.aggregate({ _sum: { tamanho: true }, where: { item: { nucleoId } } }),
  ]);
  return (i._sum.tamanho ?? 0) + (v._sum.tamanho ?? 0);
}
