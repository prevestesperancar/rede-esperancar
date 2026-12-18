import { prisma } from "@/lib/prisma";

// Próximo número de matrícula interno (sequencial, sem dados pessoais).
export async function proximoCodigoEstudante() {
  const maior = await prisma.estudante.aggregate({ _max: { codigo: true } });
  return (maior._max.codigo ?? 0) + 1;
}

export function formatarCodigoEstudante(codigo: number | null | undefined) {
  return codigo ? `EST-${String(codigo).padStart(5, "0")}` : "—";
}
