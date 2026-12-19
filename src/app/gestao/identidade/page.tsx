import { redirect } from "next/navigation";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getNucleoNome } from "@/lib/queries/gestao";
import { IdentidadeForm } from "@/components/gestao/IdentidadeForm";

export default async function IdentidadePage() {
  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");
  if (!["COORDENACAO", "APOIO_PSICOSSOCIAL", "ADMIN"].includes(session.user.role)) redirect("/gestao");

  const [identidade, nucleoNome] = await Promise.all([
    prisma.identidadeNucleo.findUnique({ where: { nucleoId: session.user.nucleoId } }),
    getNucleoNome(session.user.nucleoId),
  ]);

  return (
    <div>
      <CabecalhoNucleo nome={nucleoNome} />
      <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight mb-1">Identidade do núcleo</h1>
      <p className="text-sm text-ink-soft mb-7">
        Logo e fotos do pré-vestibular, usadas pra montar as artes das redes sociais.
      </p>
      <IdentidadeForm logoUrl={identidade?.logoUrl ?? null} fotos={identidade?.fotos ?? []} paleta={identidade?.paleta ?? []} />
    </div>
  );
}
