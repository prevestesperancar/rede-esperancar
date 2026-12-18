import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prepararEnvio } from "@/lib/r2";
import { SECOES_FOTO } from "@/lib/fotos-site";

const ROLES = ["ADMIN", "COORDENACAO"];

export async function POST(request: Request): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user || !ROLES.includes(session.user.role)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 403 });
  }
  const { nomeArquivo, contentType, secao } = (await request.json()) as {
    nomeArquivo?: string;
    contentType?: string;
    secao?: string;
  };
  if (!nomeArquivo || !SECOES_FOTO.some((s) => s.valor === secao)) {
    return NextResponse.json({ error: "Seção inválida." }, { status: 400 });
  }
  const envio = await prepararEnvio(`site/${secao}`, nomeArquivo, contentType ?? "image/jpeg");
  return NextResponse.json({ uploadUrl: envio.uploadUrl, publicUrl: envio.publicUrl });
}
