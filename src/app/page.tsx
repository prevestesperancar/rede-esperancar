import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { BuscaNucleos } from "@/components/site/BuscaNucleos";
import { CapaCarrossel } from "@/components/site/CapaCarrossel";
import { Star } from "@/components/ui/Star";
import { Tag } from "@/components/ui/Tag";
import { Button } from "@/components/ui/Button";
import {
  getEventosPublicos,
  getFotosSite,
  getMateriaisPublicos,
  getNucleos,
  getDepoimentosPublicos,
} from "@/lib/queries/site";

const PASSOS = [
  {
    titulo: "Bora conhecer a rede",
    desc: "Descubra os núcleos perto de você e como cada um se organiza.",
  },
  {
    titulo: "Garanta sua vaga",
    desc: "Preencha a inscrição do núcleo escolhido e aguarde a confirmação.",
  },
  {
    titulo: "Venha esperançar com a gente!",
    desc: "Acesse aulas, materiais e o apoio da sua turma no portal.",
  },
  {
    titulo: "Ocupe a universidade",
    desc: "Chegue ao vestibular e ao Enem com uma rede inteira na torcida!",
  },
];

const DEPOIMENTO_BG = ["bg-ink", "bg-terracotta", "bg-teal"];

function formatDate(d: Date) {
  return d
    .toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })
    .toUpperCase()
    .replace(".", "");
}

export default async function Home() {
  const [nucleos, materiais, eventos, depoimentos] = await Promise.all([
    getNucleos(),
    getMateriaisPublicos(3),
    getEventosPublicos(),
    getDepoimentosPublicos(),
  ]);
  const fotosRede = await getFotosSite("eventos");

  const fotosCapa = nucleos
    .filter((n) => n.fotoUrl)
    .map((n) => ({ id: n.id, nome: n.nome, fotoUrl: n.fotoUrl as string }));

  return (
    <div>
      <Header />

      <section className="max-w-[1320px] mx-auto px-6 pt-9 pb-16 w-full">
        <div className="grid md:grid-cols-[0.9fr_1.1fr] gap-10 lg:gap-14 items-center">
          <div>
            <span className="inline-flex items-center gap-2 font-mono text-xs font-bold tracking-wide text-terracotta uppercase mb-4">
              <Star className="w-2.5 h-2.5" />
              Pré-vestibular social e gratuito
            </span>
            <h1 className="font-display text-[clamp(2.1rem,5.2vw,3.6rem)] leading-[1.05] text-balance">
              Vem <span className="bg-yellow px-2">esperançar</span> com a
              gente!
            </h1>
            <div className="flex flex-wrap gap-3.5 mt-8">
              <Button href="/nucleos">Encontrar meu pré-vestibular →</Button>
              <Button href="/quem-somos" variant="ghost">
                Conhecer a Rede
              </Button>
            </div>
          </div>
          {fotosCapa.length > 0 ? (
            <CapaCarrossel fotos={fotosCapa} />
          ) : (
            <div className="relative rounded-[18px] overflow-hidden shadow-lg aspect-[4/5] md:aspect-[5/4]">
              <Image
                src="/images/nucleo-maracana.jpg"
                alt="Turma do Esperançar Maracanã na mobilização Todos Pela UERJ"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
                priority
              />
            </div>
          )}
        </div>
      </section>

      <section className="max-w-[1320px] mx-auto px-6 pt-6 pb-12 w-full">
        <div className="mb-9">
          <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-teal uppercase tracking-wide mb-2.5">
            <Star className="w-2 h-2" />
            Encontre seu lugar
          </span>
          <h2 className="font-display text-[clamp(1.5rem,3.2vw,2.1rem)]">
            Qual pré-vestibular fica perto de você?
          </h2>
        </div>
        <BuscaNucleos nucleos={nucleos} />
      </section>

      {fotosRede.length > 0 && (
        <section className="max-w-[1320px] mx-auto px-6 py-10 w-full">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {fotosRede.slice(0, 4).map((f, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={f.id}
                src={f.url}
                alt={f.legenda ?? "Momento da Rede Esperançar"}
                className={`w-full object-cover rounded-[18px] ${i === 0 ? "md:row-span-2 md:h-full aspect-[4/5] md:aspect-auto" : "aspect-square"}`}
              />
            ))}
          </div>
        </section>
      )}

      <section className="max-w-[1320px] mx-auto px-6 py-10 w-full">
        <div className="mb-9">
          <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-teal uppercase tracking-wide mb-2.5">
            <Star className="w-2 h-2" />
            Sua trajetória
          </span>
          <h2 className="font-display text-[clamp(1.5rem,3.2vw,2.1rem)]">
            Venha fazer parte!
          </h2>
        </div>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PASSOS.map((passo, i) => (
            <li
              key={i}
              className="passo-card relative bg-surface border border-border rounded-[18px] p-6"
              style={{ animationDelay: `${i * 0.12}s` }}
            >
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono font-bold text-[13px] text-ink-faint">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {i < PASSOS.length - 1 && (
                  <span aria-hidden="true" className="passo-seta text-terracotta font-bold text-lg">
                    →
                  </span>
                )}
              </div>
              <div className="passo-linha h-1 w-12 bg-yellow rounded-sm mb-4" />
              <div className="font-extrabold text-base mb-2">{passo.titulo}</div>
              <p className="text-sm text-ink-soft">{passo.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="max-w-[1320px] mx-auto px-6 py-10 w-full">
        <div className="mb-9">
          <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-teal uppercase tracking-wide mb-2.5">
            <Star className="w-2 h-2" />
            Quem já passou por aqui
          </span>
          <h2 className="font-display text-[clamp(1.5rem,3.2vw,2.1rem)]">
            Histórias da rede
          </h2>
        </div>
        <div className="grid sm:grid-cols-3 gap-5">
          {depoimentos.map((d, i) => (
            <div
              key={d.id}
              className={`${DEPOIMENTO_BG[i % DEPOIMENTO_BG.length]} text-paper rounded-[18px] p-6 relative overflow-hidden`}
            >
              <Star className="w-5 h-5 absolute top-4 right-4 opacity-90" />
              <p className="text-[15px] leading-relaxed">&ldquo;{d.quote}&rdquo;</p>
              <div className="flex items-center gap-2.5 mt-5">
                <div className="w-[38px] h-[38px] rounded-full overflow-hidden relative flex-shrink-0 bg-white/20 flex items-center justify-center font-display text-xs">
                  {d.fotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.fotoUrl} alt={d.nome} className="w-full h-full object-cover" />
                  ) : (
                    d.nome.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase()
                  )}
                </div>
                <div>
                  <div className="font-extrabold text-sm">{d.nome}</div>
                  <div className="text-xs opacity-75 font-mono">
                    {[d.curso, d.universidade].filter(Boolean).join(" · ")}
                  </div>
                </div>
              </div>
            </div>
          ))}
          {depoimentos.length === 0 && (
            <p className="text-sm text-ink-faint">Nenhuma história cadastrada ainda.</p>
          )}
        </div>
      </section>

      {materiais.length > 0 && (
        <section className="max-w-[1320px] mx-auto px-6 py-10 w-full">
          <div className="mb-9 flex items-end justify-between gap-5 flex-wrap">
            <div>
              <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-teal uppercase tracking-wide mb-2.5">
                <Star className="w-2 h-2" />
                Acesso livre
              </span>
              <h2 className="font-display text-[clamp(1.5rem,3.2vw,2.1rem)]">
                Materiais gratuitos
              </h2>
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-5">
            {materiais.map((m) => (
              <div
                key={m.id}
                className="bg-surface border border-border rounded-[18px] p-[22px] shadow-sm"
              >
                <div className="font-extrabold text-base mb-1.5">
                  {m.titulo}
                </div>
                <p className="text-[13px] text-ink-soft mb-3.5">
                  {m.descricao}
                </p>
                <a
                  href={m.arquivoUrl}
                  className="text-[13px] font-bold text-terracotta"
                >
                  Baixar PDF →
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {eventos.length > 0 && (
        <section className="max-w-[1320px] mx-auto px-6 py-10 w-full">
          <div className="mb-9">
            <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-teal uppercase tracking-wide mb-2.5">
              <Star className="w-2 h-2" />
              Agenda
            </span>
            <h2 className="font-display text-[clamp(1.5rem,3.2vw,2.1rem)]">
              Próximos eventos
            </h2>
          </div>
          <div className="flex flex-col rounded-[18px] overflow-hidden border border-border">
            {eventos.map((e) => (
              <div
                key={e.id}
                className="flex items-center gap-5 px-5 py-4 bg-surface border-b border-border last:border-b-0"
              >
                <div className="font-mono font-bold text-[13px] text-terracotta w-[70px] flex-shrink-0">
                  {formatDate(e.data)}
                </div>
                <div className="font-bold text-[15px] flex-1">{e.titulo}</div>
                <div className="text-[13px] text-ink-faint hidden sm:block">
                  {e.local}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="max-w-[1320px] mx-auto px-6 py-10 w-full">
        <blockquote className="max-w-[60ch] mx-auto text-center">
          <p className="font-display text-[clamp(1.2rem,2.6vw,1.6rem)] leading-snug text-ink">
            &ldquo;É preciso ter esperança, mas ter esperança do verbo esperançar; porque tem gente que tem esperança do verbo esperar.&rdquo;
          </p>
          <cite className="block mt-4 not-italic font-bold text-xs text-terracotta font-mono">— Paulo Freire</cite>
        </blockquote>
      </section>

      <section className="relative overflow-hidden">
        <Image
          src="/images/nucleo-maracana.jpg"
          alt=""
          fill
          sizes="100vw"
          className="object-cover"
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-ink/80" aria-hidden="true" />
        <div className="relative max-w-[1320px] mx-auto px-6 py-24 text-center text-paper">
          <h2 className="font-display text-[clamp(1.6rem,4vw,2.4rem)] max-w-[22ch] mx-auto text-paper">
            &ldquo;O jovem só perde a luta que ele não faz. Ser rebelde é ter ação, é se movimentar.&rdquo;
            <cite className="block mt-3.5 not-italic font-mono text-[13px] font-bold opacity-80">
              — Luiz Inácio Lula da Silva
            </cite>
          </h2>
          <p className="mt-3.5 max-w-[44ch] mx-auto text-paper/80">
            Bora encontrar o pré-vestibular mais perto de você. Ninguém entra sozinho, a gente entra junto!
          </p>
          <div className="flex flex-wrap gap-3.5 mt-7 justify-center">
            <Button href="/nucleos">Encontrar meu pré-vestibular →</Button>
            <Button href="/contato" variant="ghost" className="!text-paper !border-paper/40">
              Falar com a Rede
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
