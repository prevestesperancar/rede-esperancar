import { avisarTurmas } from "@/lib/presenca-servidor";
import { avisarVestibulares } from "@/lib/vestibular-servidor";

export const maxDuration = 60;

// Chamado de 5 em 5 minutos por um relógio externo. Pode ser chamado por qualquer um sem
// risco: só avisa o que está na hora (presença e prazos de vestibular), uma vez, e não devolve informação.
export async function POST() {
  try {
    await avisarTurmas();
  } catch (e) {
    console.error("Presença: aviso", e);
    return new Response(null, { status: 500 });
  }
  // Separado: um problema nos prazos não atrapalha o aviso da presença.
  await avisarVestibulares().catch((e) => console.error("Vestibular: aviso", (e as Error).name));
  return new Response(null, { status: 204 });
}
