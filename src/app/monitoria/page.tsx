import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { Star } from "@/components/ui/Star";
import { Button } from "@/components/ui/Button";
import { getConteudoSite } from "@/lib/queries/admin";
import { getFotosSite } from "@/lib/queries/site";

export default async function MonitoriaPage() {
  const [conteudo, fotos] = await Promise.all([getConteudoSite(), getFotosSite("monitorias")]);

  return (
    <div>
      <Header />
      <section className="max-w-[760px] mx-auto px-6 py-14">
        <span className="inline-flex items-center gap-2 font-mono text-xs font-bold tracking-wide text-terracotta uppercase mb-4">
          <Star className="w-2.5 h-2.5" />
          Monitoria
        </span>
        <h1 className="font-display text-[clamp(2rem,5vw,2.8rem)] leading-[1.05] mb-6">
          Reforço individual, além da sala de aula.
        </h1>
        {conteudo?.monitoriaTexto ? (
          <p className="text-lg text-ink-soft mb-10 whitespace-pre-line">
            {conteudo.monitoriaTexto}
          </p>
        ) : (
          <>
            <p className="text-lg text-ink-soft mb-6">
              Além das aulas regulares, a monitoria é um espaço de atendimento
              individual: o estudante conversa com um professor da disciplina que
              está cursando, no ritmo dele, para tirar dúvidas que ficaram pelo
              caminho.
            </p>
            <p className="text-base text-ink-soft mb-4">
              <strong className="text-ink">Como funciona:</strong> o pedido é feito
              pelo portal do estudante. O professor sugere horários possíveis, o
              aluno escolhe o que funciona melhor para ele e o encontro acontece por
              videochamada, pelo link fixo do próprio núcleo.
            </p>
            <p className="text-base text-ink-soft mb-4">
              <strong className="text-ink">Quem participa:</strong> estudantes
              matriculados nas turmas do núcleo e os professores de cada disciplina.
            </p>
            <p className="text-base text-ink-soft mb-4">
              <strong className="text-ink">Modalidades:</strong> há monitorias do
              próprio núcleo, para os estudantes das suas turmas, e monitorias
              globais, abertas a estudantes de toda a Rede Esperançar.
            </p>
            <p className="text-base text-ink-soft mb-10">
              <strong className="text-ink">Disciplinas:</strong> as que o núcleo
              oferece no período, sempre com um professor responsável por cada uma.
            </p>
          </>
        )}
        {fotos.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10">
            {fotos.map((f) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f.id} src={f.url} alt={f.legenda ?? "Monitoria no Esperançar"} className="aspect-square w-full object-cover rounded-[14px]" />
            ))}
          </div>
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
