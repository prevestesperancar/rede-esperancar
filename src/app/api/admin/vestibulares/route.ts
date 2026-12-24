import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { tipoValido, validarDatas } from "@/lib/vestibular";

const erro = (mensagem: string, status = 400) => Response.json({ erro: mensagem }, { status });
const ehAdmin = async () => (await auth())?.user?.role === "ADMIN";

export async function POST(request: Request) {
  if (!(await ehAdmin())) return erro("Só o admin geral cadastra as datas.", 401);
  const c = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!c) return erro("Não foi possível ler os dados.");
  try {
    if (typeof c.id === "string" && typeof c.ativo === "boolean") {
      const { count } = await prisma.exameVestibular.updateMany({ where: { id: c.id }, data: { ativo: c.ativo } });
      return count ? Response.json({ ok: true }) : erro("Exame não encontrado.", 404);
    }
    const ano = Number(c.ano);
    if (!tipoValido(c.tipo)) return erro("Escolha o exame.");
    if (!Number.isInteger(ano) || ano < 2024 || ano > 2100) return erro("Escreva o ano do vestibular, por exemplo 2028.");
    const datas = validarDatas(c.tipo, c.datas);
    if (typeof datas === "string") return erro(datas);
    const data = { ano, datas: JSON.stringify(datas) };
    if (typeof c.id === "string") {
      const { count } = await prisma.exameVestibular.updateMany({ where: { id: c.id, tipo: c.tipo }, data });
      return count ? Response.json({ ok: true }) : erro("Exame não encontrado.", 404);
    }
    await prisma.exameVestibular.create({ data: { ...data, tipo: c.tipo } });
    return Response.json({ ok: true });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return erro("Este exame já está cadastrado para esse ano. Edite o que já existe.");
    console.error("Vestibular: admin", (e as Error).name);
    return erro("Não foi possível salvar agora. Tente de novo.", 500);
  }
}

// Só apaga exame que ninguém respondeu.
export async function DELETE(request: Request) {
  if (!(await ehAdmin())) return erro("Só o admin geral apaga exames.", 401);
  const c = (await request.json().catch(() => null)) as { id?: unknown } | null;
  if (typeof c?.id !== "string") return erro("Exame não encontrado.", 404);
  const { count } = await prisma.exameVestibular.deleteMany({ where: { id: c.id, respostas: { none: {} } } });
  return count ? Response.json({ ok: true }) : erro("Este exame já tem respostas. Desligue as perguntas em vez de apagar.");
}
