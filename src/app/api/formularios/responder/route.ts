import { NextResponse } from "next/server";
import { responderFormulario } from "@/actions/formularios";

// Endereço fixo de propósito: quem está respondendo enquanto o site é atualizado não perde o envio.
export async function POST(request: Request) {
  const p = await request.json().catch(() => null);
  return NextResponse.json(await responderFormulario(p?.formularioId, p?.respostas ?? null));
}
