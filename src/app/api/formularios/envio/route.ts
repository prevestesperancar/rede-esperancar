import { NextResponse } from "next/server";
import { z } from "zod";
import { ErroFormulario, prepararAnexo } from "@/lib/formularios-servidor";

const Pedido = z.object({ formularioId: z.string().max(60), campoId: z.string().max(60), nome: z.string().max(400), mime: z.string().max(100), tamanho: z.number().int() });

export async function POST(request: Request) {
  const lido = Pedido.safeParse(await request.json().catch(() => null));
  if (!lido.success) return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  try {
    return NextResponse.json(await prepararAnexo(lido.data));
  } catch (e) {
    if (e instanceof ErroFormulario) return NextResponse.json({ erro: e.message }, { status: 400 });
    console.error("Formulário: anexo", e);
    return NextResponse.json({ erro: "Não foi possível enviar o arquivo agora. Tente de novo." }, { status: 500 });
  }
}
