import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { CONCEITOS, EXAMES, fimDo, perdeuCota } from "@/lib/vestibular";
import { diaLegivel } from "@/lib/presenca";
import { painelDoNucleo } from "@/lib/vestibular-servidor";

// Resumo na Visão geral da coordenação e dos apoios.
export async function PainelVestibular({ nucleoId }: { nucleoId: string }) {
  const { exames, pessoas, hoje } = await painelDoNucleo(nucleoId);
  if (exames.length === 0) return null;
  const ano = Math.max(...exames.map((e) => e.ano));
  const ordem = Object.keys(EXAMES);
  const doAno = exames.filter((e) => e.ano === ano).sort((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo));
  const discursiva = doAno.find((e) => e.tipo === "DISCURSIVA");
  const semCota = discursiva ? pessoas.filter((p) => perdeuCota(p.respostas.get(discursiva.id), p.direito)) : [];
  const prazo = discursiva?.datas.cotas, aberto = !!prazo && hoje <= fimDo(prazo);
  return (
    <section className="bg-surface border border-border rounded-[18px] p-5 mb-4">
      <div className="flex items-center justify-between gap-3 mb-3.5">
        <h2 className="font-extrabold text-[15px]">Vestibular {ano}</h2>
        <Link href="/gestao/vestibular" className="text-sm font-bold underline">Ver por estudante</Link>
      </div>
      {semCota.length > 0 && (
        <Link href={`/gestao/vestibular?exame=${discursiva!.id}&ver=cota`} className="flex items-start gap-2.5 rounded-2xl border-2 border-terracotta bg-terracotta/5 p-4 mb-4 text-sm">
          <TriangleAlert className="w-5 h-5 text-terracotta flex-shrink-0" aria-hidden="true" />
          <span><b>{semCota.length === 1 ? "1 estudante pode ter direito à cota da UERJ e se inscreveu sem ela." : `${semCota.length} estudantes podem ter direito à cota da UERJ e se inscreveram sem ela.`}</b>{" "}
            {aberto ? `Ainda dá tempo, até ${diaLegivel(fimDo(prazo))}.` : "Veja quem são."}</span>
        </Link>
      )}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {doAno.map((e) => {
          const rs = pessoas.flatMap((p) => p.respostas.get(e.id) ?? []);
          const n = (f: (r: (typeof rs)[number]) => boolean) => rs.filter(f).length;
          const inscritos = n((r) => r.inscrito === true);
          const linhas: [string, number][] = [
            ["Inscritos", inscritos], ["Com isenção", n((r) => r.isencao === "CONSEGUI")], ["Fizeram a prova", n((r) => r.fez === true)],
            ...(e.tipo === "DISCURSIVA" ? [["Inscritos em cota", n((r) => !!r.cota && r.cota !== "NAO")] as [string, number]] : []),
            ["Sem resposta", pessoas.length - n((r) => r.inscrito !== null)],
          ];
          const abre = e.datas.inscricao?.inicio ?? "";
          const conceitos = CONCEITOS.map((c) => [c, n((r) => r.conceito === c)] as const).filter(([, q]) => q > 0);
          const comNotas = n((r) => !!r.notas);
          return (
            <Link key={e.id} href={`/gestao/vestibular?exame=${e.id}`} className="rounded-2xl border border-border p-4 hover:border-ink">
              <h3 className="font-extrabold text-sm mb-2">{EXAMES[e.tipo].curto}</h3>
              {hoje < abre ? <p className="text-sm text-ink-soft">A inscrição abre em {diaLegivel(abre)}.</p> : <dl className="text-sm">
                {linhas.map(([rotulo, q]) => <div key={rotulo} className="flex justify-between py-0.5"><dt className="text-ink-soft">{rotulo}</dt><dd className="font-mono font-bold">{q}</dd></div>)}
              </dl>}
              {conceitos.length > 0 && <p className="text-sm mt-2 pt-2 border-t border-border">Conceitos: {conceitos.map(([c, q]) => `${q} ${c}`).join(", ")}</p>}
              {comNotas > 0 && <p className="text-sm mt-2 pt-2 border-t border-border">{comNotas === 1 ? "1 informou as notas" : `${comNotas} informaram as notas`}</p>}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
