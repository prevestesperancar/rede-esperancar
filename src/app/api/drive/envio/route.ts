import { NextResponse } from "next/server";
import { z } from "zod";
import { ErroDrive } from "@/lib/drive";
import { usuarioDoDrive } from "@/lib/drive-acesso";
import { concluirEnvioDrive, garantirCaminho, prepararEnvioDrive } from "@/lib/drive-envio";

const Pedido = z.discriminatedUnion("etapa", [
  z.object({
    etapa: z.literal("preparar"),
    paiId: z.string().max(60).nullable(),
    nome: z.string().max(400),
    tamanho: z.number().int(),
    mime: z.string().max(200),
    substituir: z.string().max(60).nullish(),
    manterOsDois: z.boolean().optional(),
  }),
  z.object({ etapa: z.literal("concluir"), bilhete: z.string().max(4000) }),
  z.object({ etapa: z.literal("caminho"), paiId: z.string().max(60).nullable(), partes: z.array(z.string().max(400)).max(30) }),
]);

export async function POST(request: Request) {
  const u = await usuarioDoDrive();
  if (!u) return NextResponse.json({ erro: "Entre de novo para usar o Drive." }, { status: 401 });
  const lido = Pedido.safeParse(await request.json().catch(() => null));
  if (!lido.success) return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  const p = lido.data;
  try {
    const resposta =
      p.etapa === "preparar" ? await prepararEnvioDrive(u, p) : p.etapa === "concluir" ? await concluirEnvioDrive(u, p.bilhete) : await garantirCaminho(u, p.paiId, p.partes);
    return NextResponse.json(resposta);
  } catch (e) {
    if (e instanceof ErroDrive) return NextResponse.json({ erro: e.message }, { status: 400 });
    console.error("Drive: envio", e);
    return NextResponse.json({ erro: "Não foi possível enviar agora. Tente de novo." }, { status: 500 });
  }
}
