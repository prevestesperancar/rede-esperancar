import { auth } from "@/lib/auth";
import { noBrasil } from "@/lib/presenca";
import { prisma } from "@/lib/prisma";
import { lerResposta } from "@/lib/vestibular";
import { vestibularDoEstudante } from "@/lib/vestibular-servidor";

const erro = (mensagem: string, status = 400) => Response.json({ erro: mensagem }, { status });

export async function POST(request: Request) {
  const u = (await auth())?.user;
  if (u?.role !== "ESTUDANTE" || u.precisaTrocarSenha) return erro("Entre de novo para responder.", 401);
  const corpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!corpo || typeof corpo !== "object") return erro("Não foi possível ler a resposta.");
  try {
    const v = await vestibularDoEstudante(u.id);
    const exame = v?.exames.find((e) => e.id === corpo.exameId && e.ativo);
    if (!v || !exame) return erro("Este exame não está mais aberto para resposta. Recarregue a página.", 404);
    const mudanca = lerResposta(exame, v.respostas.find((r) => r.exameId === exame.id), corpo.etapa, corpo, noBrasil().dia);
    if (typeof mudanca === "string") return erro(mudanca);
    const { notas, ...resto } = mudanca;
    const data = { ...resto, ...(notas === undefined ? {} : { notas: notas && JSON.stringify(notas) }) };
    const chave = { exameId: exame.id, estudanteId: v.estudanteId };
    await prisma.respostaVestibular.upsert({ where: { exameId_estudanteId: chave }, update: data, create: { ...chave, ...data } });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("Vestibular: resposta", (e as Error).name);
    return erro("Não foi possível salvar agora. Tente de novo.", 500);
  }
}
