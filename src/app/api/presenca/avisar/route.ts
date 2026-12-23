import { avisarTurmas } from "@/lib/presenca-servidor";

export const maxDuration = 60;

// Chamado de 5 em 5 minutos por um relógio externo. Pode ser chamado por qualquer um sem
// risco: só avisa turmas que estão na hora, uma vez por dia, e não devolve informação.
export async function POST() {
  try {
    await avisarTurmas();
  } catch (e) {
    console.error("Presença: aviso", e);
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
