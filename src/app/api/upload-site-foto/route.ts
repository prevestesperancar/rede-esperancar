import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { auth } from "@/lib/auth";
import { supabaseAdmin, SUPABASE_UPLOADS_BUCKET } from "@/lib/supabase";
import { SECOES_FOTO, type SecaoFoto } from "@/lib/fotos-site";

const ROLES = ["ADMIN", "COORDENACAO"];

// URL assinada pro navegador enviar a foto direto pro Supabase.
export async function POST(request: Request): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user || !ROLES.includes(session.user.role)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 403 });
  }
  const { nomeArquivo, secao } = (await request.json()) as { nomeArquivo?: string; secao?: string };
  if (!nomeArquivo || !SECOES_FOTO.some((s) => s.valor === secao)) {
    return NextResponse.json({ error: "Seção inválida." }, { status: 400 });
  }
  const extensao = nomeArquivo.includes(".") ? nomeArquivo.split(".").pop() : "jpg";
  const caminho = `site/${secao as SecaoFoto}/${randomUUID()}.${extensao}`;
  const { data, error } = await supabaseAdmin.storage.from(SUPABASE_UPLOADS_BUCKET).createSignedUploadUrl(caminho);
  if (error || !data) return NextResponse.json({ error: error?.message ?? "Erro ao gerar upload." }, { status: 400 });
  const { data: pub } = supabaseAdmin.storage.from(SUPABASE_UPLOADS_BUCKET).getPublicUrl(caminho);
  return NextResponse.json({ path: data.path, token: data.token, publicUrl: pub.publicUrl });
}
