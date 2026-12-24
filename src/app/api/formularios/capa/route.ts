import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { salvarArquivo } from "@/lib/upload";

// O navegador já manda a imagem reduzida, em JPG.
export async function POST(request: Request) {
  const erro = (texto: string, status: number) => NextResponse.json({ erro: texto }, { status });
  const u = (await auth())?.user;
  if (!u?.nucleoId || !["COORDENACAO", "ADMIN"].includes(u.role)) return erro("Entre de novo como coordenação para trocar a capa.", 401);
  const id = new URL(request.url).searchParams.get("formulario") ?? "";
  if (!(await prisma.formularioCustom.count({ where: { id, nucleoId: u.nucleoId } }))) return erro("Formulário não encontrado.", 404);
  if (Number(request.headers.get("content-length") ?? 0) > 4_000_000) return erro("A imagem é grande demais.", 400);
  const corpo = Buffer.from(await request.arrayBuffer());
  if (corpo.length > 4_000_000 || corpo.subarray(0, 3).toString("hex") !== "ffd8ff") return erro("Escolha uma imagem JPG, PNG ou WebP.", 400);
  try {
    return NextResponse.json({ url: await salvarArquivo(new File([corpo], "capa.jpg", { type: "image/jpeg" }), "formularios-capas") });
  } catch (e) {
    console.error("Formulário: capa", (e as Error).name);
    return erro("Não foi possível enviar a capa agora. Tente de novo.", 500);
  }
}
