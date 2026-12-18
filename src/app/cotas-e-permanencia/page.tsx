import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { Star } from "@/components/ui/Star";
import { Button } from "@/components/ui/Button";
import { getConteudoSite } from "@/lib/queries/admin";
import { COTAS, COTAS_REVISADO_EM } from "@/lib/cotas-conteudo";

export default async function CotasEPermanenciaPage() {
  const conteudo = await getConteudoSite();

  return (
    <div>
      <Header />
      <section className="max-w-[760px] mx-auto px-6 py-14">
        <span className="inline-flex items-center gap-2 font-mono text-xs font-bold tracking-wide text-terracotta uppercase mb-4">
          <Star className="w-2.5 h-2.5" />
          Cotas e permanência
        </span>
        <h1 className="font-display text-[clamp(2rem,5vw,2.8rem)] leading-[1.05] mb-6">
          Passar na universidade é o primeiro passo. Ficar é o segundo.
        </h1>
        <p className="text-base text-ink-soft mb-4">
          A lei de cotas garante vagas em universidades públicas para estudantes de escola pública,
          pretos, pardos, indígenas e de baixa renda. Entrar é o começo: ficar exige apoio financeiro,
          psicológico e de rede.
        </p>
        <p className="text-sm text-ink-faint mb-10">
          As regras mudam a cada edital. Informações revisadas em {COTAS_REVISADO_EM}. Confira sempre o
          edital vigente antes de se inscrever.
        </p>

        {COTAS.map((processo) => (
          <div key={processo.id} className="mb-14">
            <h2 className="font-display text-[clamp(1.5rem,3.5vw,2rem)] mb-2">{processo.nome}</h2>
            <p className="text-base text-ink-soft mb-6">{processo.subtitulo}</p>

            {processo.modalidades.map((m) => (
              <div key={m.titulo} className="mb-6">
                <div className="font-extrabold text-sm mb-2">{m.titulo}</div>
                <ul className="flex flex-col gap-2 text-[15px] text-ink-soft list-disc pl-5">
                  {m.itens.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}

            <div className="font-extrabold text-sm mb-3 mt-8">Passo a passo</div>
            <ol className="flex flex-col gap-4">
              {processo.passos.map((p, i) => (
                <li key={p.titulo} className="flex gap-4">
                  <span className="font-mono font-bold text-terracotta flex-shrink-0">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <div className="font-bold text-[15px]">{p.titulo}</div>
                    <div className="text-[15px] text-ink-soft">{p.texto}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ))}

        {conteudo?.cotasTexto && (
          <p className="text-base text-ink-soft mb-10 whitespace-pre-line">{conteudo.cotasTexto}</p>
        )}
        <div className="flex flex-wrap gap-3.5">
          <Button href="/nucleos">Encontrar meu pré-vestibular →</Button>
          <Button href="/contato" variant="ghost">
            Falar com a Rede
          </Button>
        </div>
      </section>
      <Footer />
    </div>
  );
}
