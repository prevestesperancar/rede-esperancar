import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, GraduationCap, HeartHandshake, type LucideIcon } from "lucide-react";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { InscricaoForm } from "@/components/site/InscricaoForm";
import { inscricoesAbertas, temVaga } from "@/lib/inscricoes-abertas";
import { getNucleoBySlug } from "@/lib/queries/site";

export default async function InscricaoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const nucleo = await getNucleoBySlug(slug);
  if (!nucleo) notFound();

  const turmasComVaga = nucleo.turmas.filter(
    (t) => t.matriculas.length < t.capacidade
  );

  const abertas = inscricoesAbertas(nucleo.formularios, nucleo.turmas);
  const vagas = temVaga(abertas);

  return (
    <div>
      <Header />
      <section className="max-w-[560px] mx-auto px-6 py-14">
        <Link
          href={`/nucleos/${nucleo.slug}`}
          className="text-sm font-bold text-ink-soft hover:text-ink"
        >
          ← {nucleo.nome}
        </Link>
        <h1 className="font-display text-2xl mt-3 mb-1">Inscrever-se neste núcleo</h1>
        <p className="text-sm text-ink-soft mb-7">
          {vagas || abertas.voluntarios.length > 0
            ? "Sua inscrição fica pendente até a coordenação do núcleo analisar."
            : "As inscrições estão encerradas neste núcleo no momento."}
        </p>

        <div className="space-y-3.5">
          {abertas.estudantes.map((f) => <Opcao key={f.id} id={f.id} titulo={f.titulo} rotulo="Quero estudar" Icone={GraduationCap} />)}
          {abertas.turmas && (
            <div className="bg-surface border border-border rounded-[18px] p-6">
              <InscricaoForm turmas={turmasComVaga.map((t) => ({ id: t.id, nome: t.nome, periodo: t.periodo }))} />
            </div>
          )}
          {abertas.voluntarios.map((f) => <Opcao key={f.id} id={f.id} titulo={f.titulo} rotulo="Quero ser voluntário(a)" Icone={HeartHandshake} />)}
        </div>
      </section>
      <Footer />
    </div>
  );
}

function Opcao({ id, titulo, rotulo, Icone }: { id: string; titulo: string; rotulo: string; Icone: LucideIcon }) {
  return (
    <Link href={`/formularios/${id}`} className="flex items-center gap-4 bg-surface border border-border rounded-[18px] p-5 hover:border-ink">
      <span className="grid place-items-center w-11 h-11 rounded-full bg-yellow text-ink flex-shrink-0"><Icone size={20} aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{rotulo}</span>
        <span className="block text-sm text-ink-soft break-words">{titulo}</span>
      </span>
      <ArrowRight size={18} aria-hidden className="flex-shrink-0" />
    </Link>
  );
}
