import { Header } from "@/components/site/Header";
import { MosaicoFotos } from "@/components/site/MosaicoFotos";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Footer } from "@/components/site/Footer";
import { Star } from "@/components/ui/Star";
import { Button } from "@/components/ui/Button";
import { getSiteStats, getFotosSite } from "@/lib/queries/site";
import { getConteudoSite } from "@/lib/queries/admin";

export default async function QuemSomosPage() {
  const [stats, conteudo, fotos] = await Promise.all([getSiteStats(), getConteudoSite(), getFotosSite("quem-somos")]);

  return (
    <div>
      <Header />
      <section className="max-w-[1320px] mx-auto px-6 py-10">
        <Etiqueta>Quem somos nós</Etiqueta>
        <h1 className="font-display text-[clamp(2rem,5vw,2.8rem)] leading-[1.05] mb-6">
          Uma rede de pré-vestibulares sociais e gratuitos.
        </h1>
        {conteudo?.quemSomosTexto ? (
          <p className="text-lg text-ink-soft mb-10 whitespace-pre-line">
            {conteudo.quemSomosTexto}
          </p>
        ) : (
          <>
            <p className="text-lg text-ink-soft mb-6">
              A Rede Esperançar reúne pré-vestibulares sociais e gratuitos
              espalhados pelo Rio de Janeiro. Cada núcleo tem sua própria equipe
              e seu jeito de funcionar, mas todos caminham juntos, compartilhando
              aulas, materiais, eventos e apoio entre si.
            </p>
            <p className="text-lg text-ink-soft mb-6">
              Quem faz a Rede são pessoas que se dedicam por vontade própria:
              estudantes que já passaram pelo cursinho e voltam para ajudar,
              professores, monitores, coordenadores e voluntários de diferentes
              áreas. Cada um contribui do seu jeito, com o tempo que tem.
            </p>
            <p className="text-lg text-ink-soft mb-10">
              No dia a dia, a atuação inclui aulas regulares, monitorias
              individuais, simulados, eventos, encontros e mobilizações. O objetivo
              é que quem chega ao cursinho encontre um lugar onde estudar, tirar
              dúvidas e se sentir parte de uma turma.
            </p>
          </>
        )}

        <div className="grid grid-cols-3 gap-5 mb-10 border-y border-border py-7">
          <div>
            <div className="font-mono font-bold text-3xl text-terracotta">
              {String(stats.nucleos).padStart(2, "0")}
            </div>
            <div className="text-[13px] font-semibold text-ink-soft mt-0.5">
              Núcleos ativos
            </div>
          </div>
          <div>
            <div className="font-mono font-bold text-3xl text-terracotta">
              {stats.estudantes}
            </div>
            <div className="text-[13px] font-semibold text-ink-soft mt-0.5">
              Estudantes na rede
            </div>
          </div>
          <div>
            <div className="font-mono font-bold text-3xl text-terracotta">
              {String(stats.cidades).padStart(2, "0")}
            </div>
            <div className="text-[13px] font-semibold text-ink-soft mt-0.5">
              Cidades atendidas
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3.5">
          <Button href="/nucleos">Encontrar meu pré-vestibular →</Button>
          <Button href="/contato" variant="ghost">
            Falar com a Rede
          </Button>
        </div>
        {fotos.length > 0 && <div className="mt-10"><MosaicoFotos fotos={fotos} alt="Estudantes e equipe da Rede Esperançar" /></div>}
      </section>
      <Footer />
    </div>
  );
}
