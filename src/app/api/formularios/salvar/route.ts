import { NextResponse } from "next/server";
import { salvarFormulario } from "@/actions/formularios";
import { auth } from "@/lib/auth";

// Endereço fixo de propósito: um editor aberto antes de o site ser atualizado continua conseguindo salvar.
export async function POST(request: Request) {
  const p = await request.json().catch(() => null);
  if (!p || typeof p.formularioId !== "string" || !p.dados) return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  if (!(await auth())?.user) return NextResponse.json({ erro: "Sua sessão terminou. Entre de novo em outra aba e volte aqui para salvar." }, { status: 401 });
  try {
    return NextResponse.json(await salvarFormulario(p.formularioId, p.dados));
  } catch (e) {
    console.error("Formulário: salvar", e);
    return NextResponse.json({ erro: "Não foi possível salvar agora. Tente de novo." }, { status: 500 });
  }
}
