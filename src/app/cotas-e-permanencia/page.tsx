import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Button } from "@/components/ui/Button";
import { getConteudoSite } from "@/lib/queries/admin";
import { COTAS, COTAS_REVISADO_EM } from "@/lib/cotas-conteudo";

export default async function CotasEPermanenciaPage() {
  const conteudo = await getConteudoSite();

  return (
    <div>
      <Header />
      <main className="max-w-[1320px] mx-auto px-6 py-10">
        <div className="grid lg:grid-cols-[0.9fr_1.4fr] gap-10 lg:gap-16">
          <aside className="lg:sticky lg:top-8 lg:self-start">
            <Etiqueta>Cotas e permanência</Etiqueta>
            <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[1.05] mb-5">
              Passar na universidade é o primeiro passo. Ficar é o segundo.
            </h1>
            <p className="text-[17px] text-ink-soft mb-4">
              A lei de cotas garante vagas em universidades públicas para estudantes de escola pública,
              pretos, pardos, indígenas e de baixa renda. Entrar é o começo: ficar exige apoio.
            </p>
            <p className="text-sm text-ink-faint mb-8">
              As regras mudam a cada edital. Revisado em {COTAS_REVISADO_EM}. Confira sempre o edital vigente.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button href="/nucleos">Encontrar meu pré-vestibular →</Button>
              <Button href="/contato" variant="ghost">Falar com a Rede</Button>
            </div>
          </aside>

          <div className="grid md:grid-cols-2 gap-6">
            {COTAS.map((processo) => (
              <section key={processo.id} className="bg-surface border border-border rounded-[20px] p-6 flex flex-col gap-6">
                <div>
                  <h2 className="font-display text-2xl mb-1">{processo.nome}</h2>
                  <p className="text-[15px] text-ink-soft">{processo.subtitulo}</p>
                </div>

                {processo.modalidades.map((m) => (
                  <div key={m.titulo}>
                    <div className="font-extrabold text-sm mb-2">{m.titulo}</div>
                    <ul className="flex flex-col gap-2 text-[14px] text-ink-soft list-disc pl-5">
                      {m.itens.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ))}

                <div>
                  <div className="font-extrabold text-sm mb-3">Passo a passo</div>
                  <ol className="flex flex-col gap-3">
                    {processo.passos.map((p, i) => (
                      <li key={p.titulo} className="flex gap-3 rounded-xl bg-paper p-3.5">
                        <span className="font-display text-lg text-terracotta leading-none pt-0.5">{i + 1}</span>
                        <div>
                          <div className="font-bold text-[14px]">{p.titulo}</div>
                          <div className="text-[13px] text-ink-soft">{p.texto}</div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </section>
            ))}
          </div>
        </div>

        {conteudo?.cotasTexto && (
          <p className="text-base text-ink-soft mt-10 whitespace-pre-line max-w-3xl">{conteudo.cotasTexto}</p>
        )}
      </main>
      <Footer />
    </div>
  );
}
