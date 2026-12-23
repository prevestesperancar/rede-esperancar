import { prisma } from "@/lib/prisma";
import { podeAbrir, usuarioDoDrive } from "@/lib/drive-acesso";
import { chaveMini, enderecoDeLeitura } from "@/lib/drive-armazem";

// Confere a permissão a cada pedido e só então entrega um endereço que vence em 5 minutos.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const q = new URL(request.url).searchParams;
  const u = await usuarioDoDrive();
  if (!u) return new Response("Entre para ver este arquivo.", { status: 401 });
  if (!(await podeAbrir(u, id))) return new Response("Arquivo não encontrado.", { status: 404 });

  const item = await prisma.itemDrive.findUnique({ where: { id } });
  const versaoId = q.get("versao");
  const fonte = versaoId ? await prisma.versaoDrive.findFirst({ where: { id: versaoId, itemId: id } }) : item;
  if (!item || !fonte?.chave) return new Response("Arquivo não encontrado.", { status: 404 });

  const mini = q.has("mini") && fonte.miniatura;
  const url = mini
    ? await enderecoDeLeitura(chaveMini(fonte.chave), "miniatura.webp", "image/webp", false)
    : await enderecoDeLeitura(fonte.chave, item.nome, fonte.mime, q.has("baixar"));
  return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": mini ? "private, max-age=240" : "private, no-store", "Referrer-Policy": "no-referrer" } });
}
