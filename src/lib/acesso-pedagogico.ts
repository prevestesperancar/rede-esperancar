import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PAPEL_PEDAGOGICO, areasValidas, type AreaPedagogica } from "@/lib/pedagogico";

type Usuario = { id: string; role: string };

// Lê do banco, e não da sessão, para que desligar uma área valha na hora.
export async function getAreasPedagogicas(userId: string): Promise<AreaPedagogica[]> {
  const usuario = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, areasPedagogicas: true },
  });
  return usuario?.role === PAPEL_PEDAGOGICO ? areasValidas(usuario.areasPedagogicas) : [];
}

export async function pedagogicoTemArea(user: Usuario | undefined, ...areas: AreaPedagogica[]) {
  if (user?.role !== PAPEL_PEDAGOGICO) return false;
  const liberadas = await getAreasPedagogicas(user.id);
  return areas.some((a) => liberadas.includes(a));
}

// Para páginas: só restringe o apoio pedagógico; os outros papéis seguem as regras de cada página.
export async function exigirAreaNaPagina(user: Usuario, area: AreaPedagogica) {
  if (user.role === PAPEL_PEDAGOGICO && !(await pedagogicoTemArea(user, area))) redirect("/gestao");
}
