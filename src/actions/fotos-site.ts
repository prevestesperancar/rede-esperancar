"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SECOES_FOTO } from "@/lib/fotos-site";

const ROLES = ["ADMIN", "COORDENACAO"];

async function requireAdminOuCoordenacao() {
  const session = await auth();
  if (!session?.user || !ROLES.includes(session.user.role)) throw new Error("Não autorizado.");
}

export async function adicionarFotoSite(secao: string, url: string, legenda: string | null) {
  await requireAdminOuCoordenacao();
  if (!SECOES_FOTO.some((s) => s.valor === secao)) throw new Error("Seção inválida.");
  const ultima = await prisma.fotoSite.findFirst({ where: { secao }, orderBy: { ordem: "desc" } });
  await prisma.fotoSite.create({
    data: { secao, url, legenda: legenda || null, ordem: (ultima?.ordem ?? 0) + 1 },
  });
  revalidatePath("/admin/conteudo");
  revalidatePath("/monitoria");
  revalidatePath("/eventos");
  revalidatePath("/quem-somos");
}

export async function removerFotoSite(id: string) {
  await requireAdminOuCoordenacao();
  await prisma.fotoSite.delete({ where: { id } });
  revalidatePath("/admin/conteudo");
  revalidatePath("/monitoria");
  revalidatePath("/eventos");
  revalidatePath("/quem-somos");
}
