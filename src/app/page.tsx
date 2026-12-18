import Image from "next/image";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { CapaCarrossel } from "@/components/site/CapaCarrossel";
import { BuscaNucleos } from "@/components/site/BuscaNucleos";
import { MosaicoFotos } from "@/components/site/MosaicoFotos";
import { Star } from "@/components/ui/Star";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Button } from "@/components/ui/Button";
import {
  getEventosPublicos,
  getFotosSite,
  getMateriaisPublicos,
  getNucleos,
  getDepoimentosPublicos,
} from "@/lib/queries/site";

const SERVICOS = [
  { titulo: "Aulas regulares", desc: "Turmas por disciplina, com professores e materiais do próprio núcleo." },
  { titulo: "Monitorias", desc: "Atendimento individual para tirar dúvidas no seu ritmo." },
  { titulo: "Simulados", desc: "Provas no formato da UERJ e do ENEM, com correção e resultado." },
  { titulo: "Eventos", desc: "Encontros, mutirões e atividades abertas à comunidade." },
];

const PASSOS = [
  { titulo: "Bora conhecer a rede", desc: "Descubra os núcleos perto de você e como cada um se organiza." },
  { titulo: "Garanta sua vaga", desc: "Preencha a inscrição do núcleo escolhido e aguarde a confirmação." },
  { titulo: "Venha esperançar com a gente!", desc: "Acesse aulas, materiais e o apoio da sua turma no portal." },
  { titulo: "Ocupe a universidade", desc: "Chegue ao vestibular e ao Enem com uma rede inteira na torcida!" },
];

function formatDate(d: Date) {
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).toUpperCase().replace(".", "");
}

export default async function Home() {
  const [nucleos, materiais, eventos, depoimentos, fotosRede] = await Promise.all([
    getNucleos(),
    getMateriaisPublicos(3),
    getEventosPublicos(),
    getDepoimentosPublicos(),
    getFotosSite("eventos"),
  ]);

  const fotosCapa = nucleos
    .filter((n) => n.fotoUrl)
    .map((n) => ({ id: n.id, nome: n.nome, fotoUrl: n.fotoUrl as string }));

  return (
    <div>
      <Header />

      {/* HERO */}
      <section className="max-w-[1320px] mx-auto px-6 pt-8 pb-16 w-full">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 relative z-10">
            <h1 className="font-display text-[clamp(2.6rem,5.6vw,5rem)] leading-[0.95] tracking-tight text-balance">
              Vem <span className="bg-yellow px-3">esperançar</span> com a gente!
            </h1>
            <p className="mt-8 max-w-[46ch] text-[18px] leading-relaxed text-ink-soft">
              Pré-vestibulares populares em todo o Rio, feitos por quem acredita que a universidade pública é nossa.
            </p>
            <div className="mt-9 flex flex-wrap gap-3.5">
              <Button href="/nucleos">Encontrar meu pré-vestibular →</Button>
              <Button href="/quem-somos" variant="ghost">Conhecer a Rede</Button>
            </div>
          </div>

          <div className="lg:col-span-5 relative z-0">
            <div className="relative">
              <div className="absolute inset-0 translate-x-4 translate-y-4 bg-yellow rounded-[22px]" aria-hidden="true" />
            {fotosCapa.length > 0 ? (
              <CapaCarrossel fotos={fotosCapa} />
            ) : (
              <div className="relative rounded-[22px] overflow-hidden aspect-[4/5]">
                <Image
                  src="/images/nucleo-maracana.jpg"
                  alt="Turma do Esperançar Maracanã na mobilização Todos Pela UERJ"
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                  priority
                />
              </div>
            )}
            </div>
          </div>
        </div>
      </section>

      {/* SERVIÇOS (faixa preta) */}
      <section className="bg-ink text-paper">
        <div className="max-w-[1320px] mx-auto px-6 py-16">
          <div className="grid lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4">
              <Etiqueta className="!text-paper [&>span:last-child]:text-paper">O que a Rede faz</Etiqueta>
              <h2 className="font-display text-[clamp(2.2rem,4.5vw,3.4rem)] leading-[1]">
                Tudo o que você precisa pra chegar lá.
              </h2>
            </div>
            <div className="lg:col-span-8 grid sm:grid-cols-2 gap-x-10 gap-y-10">
              {SERVICOS.map((s, i) => (
                <div key={s.titulo} className="border-t-2 border-yellow pt-5">
                  <div className="font-display text-yellow text-3xl mb-2">{String(i + 1).padStart(2, "0")}</div>
                  <div className="font-extrabold text-xl mb-2">{s.titulo}</div>
                  <p className="text-[15px] text-paper/75 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* BUSCA DE NÚCLEOS */}
      <section className="max-w-[1320px] mx-auto px-6 py-16 w-full">
        <div className="grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <Etiqueta>Encontre seu lugar</Etiqueta>
            <h2 className="font-display text-[clamp(2.2rem,4.5vw,3.4rem)] leading-[1]">
              Qual pré-vestibular fica perto de você?
            </h2>
          </div>
          <div className="lg:col-span-7">
            <BuscaNucleos nucleos={nucleos} />
          </div>
        </div>
      </section>

      {/* MOSAICO DE FOTOS */}
      {fotosRede.length > 0 && (
        <section className="max-w-[1320px] mx-auto px-6 pb-16 w-full">
          <MosaicoFotos fotos={fotosRede.slice(0, 5)} alt="Momento da Rede Esperançar" />
        </section>
      )}

      {/* PASSOS (linha do tempo) */}
      <section className="max-w-[1320px] mx-auto px-6 pb-20 w-full">
        <div className="mb-14 flex flex-wrap items-end justify-between gap-6">
          <div>
            <Etiqueta>Sua trajetória</Etiqueta>
            <h2 className="font-display text-[clamp(2.2rem,4.5vw,3.4rem)] leading-[1]">Venha fazer parte!</h2>
          </div>
        </div>
        <ol className="relative grid md:grid-cols-4 gap-10 md:gap-6">
          <span aria-hidden="true" className="hidden md:block absolute top-7 left-0 right-0 h-[3px] bg-ink/15" />
          {PASSOS.map((passo, i) => (
            <li key={i} className="group relative">
              <div className="relative z-10 w-14 h-14 rounded-full bg-yellow text-ink flex items-center justify-center font-display text-xl mb-6 border-4 border-paper transition-colors duration-300 group-hover:bg-ink group-hover:text-yellow">
                {String(i + 1).padStart(2, "0")}
              </div>
              <div className="font-extrabold text-lg mb-2">{passo.titulo}</div>
              <p className="text-[15px] text-ink-soft">{passo.desc}</p>
              {i < PASSOS.length - 1 && (
                <span aria-hidden="true" className="hidden md:block absolute top-5 -right-5 text-2xl font-bold">→</span>
              )}
            </li>
          ))}
        </ol>
      </section>

      {/* HISTÓRIAS (faixa amarela) */}
      {depoimentos.length > 0 && (
        <section className="bg-yellow text-ink">
          <div className="max-w-[1320px] mx-auto px-6 py-16">
            <div className="mb-10">
              <Etiqueta>Quem já passou por aqui</Etiqueta>
              <h2 className="font-display text-[clamp(2.2rem,4.5vw,3.4rem)] leading-[1]">Histórias da rede</h2>
            </div>
            <div className="grid sm:grid-cols-3 gap-5">
              {depoimentos.map((d) => (
                <figure key={d.id} className="bg-paper text-ink rounded-[18px] p-6 shadow-sm flex flex-col gap-5">
                  <blockquote className="text-[15px] leading-relaxed">&ldquo;{d.quote}&rdquo;</blockquote>
                  <figcaption className="mt-auto flex items-center gap-3">
                    {d.fotoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={d.fotoUrl} alt={d.nome} className="w-11 h-11 rounded-full object-cover flex-shrink-0 border border-ink/10" />
                    ) : (
                      <span className="w-11 h-11 rounded-full bg-yellow flex items-center justify-center font-display text-sm flex-shrink-0">
                        {d.nome.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
                      </span>
                    )}
                    <span>
                      <span className="block font-extrabold text-sm">{d.nome}</span>
                      <span className="block text-xs opacity-70 font-mono">{[d.curso, d.universidade].filter(Boolean).join(" · ")}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* MATERIAIS E EVENTOS */}
      <section className="max-w-[1320px] mx-auto px-6 py-16 w-full grid lg:grid-cols-2 gap-12">
        {materiais.length > 0 && (
          <div>
            <Etiqueta>Acesso livre</Etiqueta>
            <h2 className="font-display text-[clamp(2rem,4vw,2.8rem)] leading-[1] mb-8">Materiais gratuitos</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              {materiais.map((m, i) => (
                <a
                  key={m.id}
                  href={m.arquivoUrl}
                  className={`group flex flex-col justify-between min-h-[220px] rounded-[20px] p-6 transition-transform hover:-translate-y-1 ${i % 2 === 0 ? "bg-ink text-paper" : "bg-yellow text-ink"}`}
                >
                  <span className="inline-flex self-start rounded-full bg-paper/15 px-3 py-1 text-xs font-bold">PDF</span>
                  <div>
                    <div className="font-display text-2xl leading-tight mb-2">{m.titulo}</div>
                    <p className="text-[13px] opacity-80 line-clamp-3">{m.descricao}</p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold">
                    Baixar <span className="transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}
        {eventos.length > 0 && (
          <div>
            <Etiqueta>Agenda</Etiqueta>
            <h2 className="font-display text-[clamp(2rem,4vw,2.8rem)] leading-[1] mb-8">Próximos eventos</h2>
            <div className="flex flex-col divide-y divide-border border-y border-border">
              {eventos.map((e) => (
                <div key={e.id} className="flex items-center gap-5 py-4">
                  <div className="font-display text-xl w-[78px] flex-shrink-0">{formatDate(e.data)}</div>
                  <div className="font-bold text-[15px] flex-1">{e.titulo}</div>
                  <div className="text-[13px] text-ink-faint hidden sm:block">{e.local}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* PAULO FREIRE */}
      <section className="max-w-[1320px] mx-auto px-6 py-14 w-full">
        <blockquote className="max-w-[60ch] mx-auto text-center">
          <p className="font-display text-[clamp(1.3rem,2.6vw,1.8rem)] leading-snug text-ink">
            &ldquo;É preciso ter esperança, mas ter esperança do verbo esperançar; porque tem gente que tem esperança do verbo esperar.&rdquo;
          </p>
          <cite className="block mt-4 not-italic font-bold text-xs font-mono text-ink-soft">— Paulo Freire</cite>
        </blockquote>
      </section>

      {/* CTA FINAL (foto de fundo) */}
      <section className="relative overflow-hidden">
        <Image src="/images/nucleo-maracana.jpg" alt="" fill sizes="100vw" className="object-cover" aria-hidden="true" />
        <div className="absolute inset-0 bg-ink/80" aria-hidden="true" />
        <div className="relative max-w-[1320px] mx-auto px-6 py-24 text-paper">
          <h2 className="font-display text-[clamp(2.4rem,6vw,4.6rem)] leading-[0.95] max-w-[18ch]">
            O jovem só perde a luta que ele não faz.
          </h2>
          <cite className="block mt-5 not-italic font-mono text-[13px] font-bold opacity-80">— Luiz Inácio Lula da Silva</cite>
          <div className="mt-9 flex flex-wrap gap-3.5">
            <Button href="/nucleos">Encontrar meu pré-vestibular →</Button>
            <Button href="/contato" variant="ghost" className="!text-paper !border-paper/40">Falar com a Rede</Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
