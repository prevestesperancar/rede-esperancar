import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { ErroDrive } from "@/lib/drive";
import { concluirPresenca, prepararPresenca } from "@/lib/presenca-servidor";

export const maxDuration = 60;

export async function POST(request: Request) {
  const u = (await auth())?.user;
  if (u?.role !== "ESTUDANTE" || u.precisaTrocarSenha) return NextResponse.json({ erro: "Entre de novo para registrar a presença." }, { status: 401 });
  const corpo = await request.json().catch(() => null);
  try {
    if (corpo?.etapa === "preparar") return NextResponse.json(await prepararPresenca(u.id));
    if (corpo?.etapa === "concluir" && typeof corpo.bilhete === "string" && corpo.bilhete.length < 4000) {
      await concluirPresenca(u.id, corpo.bilhete);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  } catch (e) {
    if (e instanceof ErroDrive) return NextResponse.json({ erro: e.message }, { status: 400 });
    console.error("Presença:", e);
    return NextResponse.json({ erro: "Não foi possível registrar agora. Tente de novo." }, { status: 500 });
  }
}
