import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prepararEnvio } from "@/lib/r2";

const ROLES = ["COORDENACAO", "APOIO_PSICOSSOCIAL", "ADMIN"];

export async function POST(request: Request): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user || !ROLES.includes(session.user.role)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 403 });
  }
  const { nomeArquivo, contentType, tipo } = (await request.json()) as {
    nomeArquivo?: string;
    contentType?: string;
    tipo?: "logo" | "foto";
  };
  if (!nomeArquivo || !tipo) return NextResponse.json({ error: "Arquivo inválido." }, { status: 400 });
  const pasta = `identidade/${session.user.nucleoId ?? "sem-nucleo"}/${tipo}`;
  const envio = await prepararEnvio(pasta, nomeArquivo, contentType ?? "image/png");
  return NextResponse.json({ uploadUrl: envio.uploadUrl, publicUrl: envio.publicUrl });
}
