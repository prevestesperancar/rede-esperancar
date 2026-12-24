import sharp from "sharp";
import { guardarImagem, lerImagem, quemCertifica, responderErro } from "@/lib/certificados-servidor";
import { prisma } from "@/lib/prisma";

// Mostra a assinatura atual só para a coordenação do próprio núcleo.
export async function GET() {
  const u = await quemCertifica();
  if (!u) return new Response("Não autorizado.", { status: 401 });
  const a = await prisma.assinaturaCertificado.findFirst({ where: { nucleoId: u.nucleoId, ativa: true }, orderBy: { createdAt: "desc" } });
  const png = a && lerImagem(a.imagem);
  if (!png) return new Response("Sem assinatura.", { status: 404 });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store" } });
}

// O navegador já manda a assinatura recortada, em PNG com fundo transparente.
export async function POST(request: Request) {
  const u = await quemCertifica();
  if (!u) return responderErro("Entre de novo como coordenação para salvar a assinatura.", 401);
  if (Number(request.headers.get("content-length") ?? 0) > 2_000_000) return responderErro("A imagem é grande demais.");
  try {
    const b = (await request.json()) as { nome?: unknown; cargo?: unknown; imagem?: unknown };
    const nome = String(b.nome ?? "").trim().slice(0, 120), cargo = String(b.cargo ?? "").trim().slice(0, 80);
    if (nome.length < 2 || !cargo) return responderErro("Preencha o nome e o cargo de quem assina.");
    const atual = await prisma.assinaturaCertificado.findFirst({ where: { nucleoId: u.nucleoId, ativa: true }, orderBy: { createdAt: "desc" } });
    let imagem = atual?.imagem;
    if (typeof b.imagem === "string" && b.imagem) {
      const png = Buffer.from(b.imagem.replace(/^data:image\/png;base64,/, ""), "base64");
      if (png.subarray(1, 4).toString() !== "PNG") return responderErro("Não foi possível ler a assinatura. Tente outra imagem.");
      imagem = guardarImagem(await sharp(png, { limitInputPixels: 4_000_000 }).resize({ width: 900, height: 400, fit: "inside", withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer());
    }
    if (!imagem) return responderErro("Desenhe a assinatura ou envie uma foto dela.");
    await prisma.$transaction([
      prisma.assinaturaCertificado.updateMany({ where: { nucleoId: u.nucleoId, ativa: true }, data: { ativa: false } }),
      prisma.assinaturaCertificado.create({ data: { nucleoId: u.nucleoId, nome, cargo, imagem, criadaPor: u.id } }),
    ]);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("Certificados: assinatura", (e as Error).name);
    return responderErro("Não foi possível salvar a assinatura agora. Tente de novo.", 500);
  }
}
