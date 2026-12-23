import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { pedagogicoTemArea } from "@/lib/acesso-pedagogico";
import { prepararEnvio } from "@/lib/r2";

const ROLES = ["PROFESSOR", "COORDENACAO", "ADMIN"];

export async function POST(request: Request): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user || (!ROLES.includes(session.user.role) && !(await pedagogicoTemArea(session.user, "questoes")))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 403 });
  }
  const { nomeArquivo, contentType } = (await request.json()) as { nomeArquivo?: string; contentType?: string };
  if (!nomeArquivo) return NextResponse.json({ error: "Arquivo inválido." }, { status: 400 });
  const envio = await prepararEnvio("questoes", nomeArquivo, contentType ?? "image/png");
  return NextResponse.json({ uploadUrl: envio.uploadUrl, publicUrl: envio.publicUrl });
}
