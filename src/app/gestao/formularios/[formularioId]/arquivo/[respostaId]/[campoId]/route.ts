import { auth } from "@/lib/auth";
import { enderecoDeLeitura } from "@/lib/drive-armazem";
import { ehArquivo } from "@/lib/formularios";
import { prisma } from "@/lib/prisma";

const PERMITIDOS = ["COORDENACAO", "ADMIN"];

// Documento anexado: só a coordenação do núcleo abre, por um endereço que vence em 5 minutos.
export async function GET(_: Request, { params }: { params: Promise<{ formularioId: string; respostaId: string; campoId: string }> }) {
  const { formularioId, respostaId, campoId } = await params;
  const u = (await auth())?.user;
  if (!u?.nucleoId || u.precisaTrocarSenha || !PERMITIDOS.includes(u.role)) return new Response("Não autorizado.", { status: 401 });
  const r = await prisma.formularioResposta.findFirst({ where: { id: respostaId, formularioId, formulario: { nucleoId: u.nucleoId } }, select: { respostas: true } });
  const a = r && (JSON.parse(r.respostas) as Record<string, unknown>)[campoId];
  if (!ehArquivo(a)) return new Response("Arquivo não encontrado.", { status: 404 });
  return new Response(null, { status: 302, headers: { Location: await enderecoDeLeitura(a.chave, a.nome, a.mime, false), "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
