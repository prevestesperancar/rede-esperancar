import { CartaoExame, NovoExame } from "@/components/vestibular/ExameAdmin";
import { noBrasil } from "@/lib/presenca";
import { prisma } from "@/lib/prisma";
import { paraExame } from "@/lib/vestibular-servidor";

export default async function AdminVestibularesPage() {
  const [linhas, afetados] = await Promise.all([
    prisma.exameVestibular.findMany({ orderBy: [{ ano: "desc" }, { tipo: "asc" }], include: { _count: { select: { respostas: true } } } }),
    prisma.estudante.count({ where: { arquivado: false, matriculas: { some: { status: "APROVADA" } } } }),
  ]);
  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-2xl mb-1">Vestibulares</h1>
      <p className="text-sm text-ink-soft mb-6">Cadastre as datas dos editais. Elas valem para todos os núcleos e decidem quando o app pergunta aos estudantes sobre inscrição, prova, resultado e cota.</p>
      <div className="flex flex-col gap-4">
        <NovoExame anoInicial={Number(noBrasil().dia.slice(0, 4)) + 1} />
        {linhas.flatMap((l) => paraExame(l).map((e) => <CartaoExame key={e.id} exame={e} respostas={l._count.respostas} afetados={afetados} />))}
        {linhas.length === 0 && <p className="text-sm text-ink-soft">Nenhum exame cadastrado ainda.</p>}
      </div>
    </div>
  );
}
