import Link from "next/link";
import { redirect } from "next/navigation";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { CalendarioMensal } from "@/components/gestao/CalendarioMensal";
import { AbrirNovoForm } from "@/components/gestao/AbrirNovoForm";
import { auth } from "@/lib/auth";
import { exigirAreaNaPagina } from "@/lib/acesso-pedagogico";
import { getEventosDoNucleo, getNucleoNome, getGaleriaEventosDoNucleo } from "@/lib/queries/gestao";
import { apagarEvento, apagarGaleriaEvento } from "@/actions/gestao";
import { NovoEventoForm } from "@/components/gestao/NovoEventoForm";
import { NovaFotoEventoForm } from "@/components/gestao/NovaFotoEventoForm";
import { ApagarItemButton } from "@/components/gestao/ApagarItemButton";

export default async function GestaoEventosPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string; mes?: string }>;
}) {
  const { vista, mes } = await searchParams;
  const calendario = vista === "calendario";
  const agora = new Date();
  const mesAtual = agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
  const mesVisto = mes && /^\d{4}-\d{2}$/.test(mes) ? mes : mesAtual;

  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");
  await exigirAreaNaPagina(session.user, "eventos");

  const [eventos, nucleoNome, galeria] = await Promise.all([
    getEventosDoNucleo(session.user.nucleoId),
    getNucleoNome(session.user.nucleoId),
    getGaleriaEventosDoNucleo(session.user.nucleoId),
  ]);

  return (
    <div>
      <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
        <div>
          <CabecalhoNucleo nome={nucleoNome} />
          <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight">Eventos</h1>
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <AbrirNovoForm rotulo="Novo evento"><NovoEventoForm  /></AbrirNovoForm>
        <div className="flex gap-2">
          <Link href="/gestao/eventos" className={`text-sm font-bold px-4 py-2 rounded-full border ${!calendario ? "bg-ink text-paper border-ink" : "border-border-strong"}`}>Lista</Link>
          <Link href={`/gestao/eventos?vista=calendario&mes=${mesVisto}`} className={`text-sm font-bold px-4 py-2 rounded-full border ${calendario ? "bg-ink text-paper border-ink" : "border-border-strong"}`}>Calendário</Link>
        </div>
      </div>

      {calendario ? (
        <div className="bg-paper rounded-[18px]">
          <CalendarioMensal
            mes={mesVisto}
            base="/gestao/eventos?vista=calendario"
            itens={eventos.map((e) => ({ id: e.id, titulo: e.titulo, data: e.data }))}
          />
        </div>
      ) : (
      <div className="bg-surface border border-border rounded-[18px] overflow-hidden">
        {eventos.map((e) => (
          <div
            key={e.id}
            className="flex items-center gap-4 px-5 py-4 border-b border-border last:border-b-0"
          >
            <div className="font-mono font-bold text-xs text-terracotta w-[110px] flex-shrink-0">
              {e.data.toLocaleDateString("pt-BR", {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-sm">{e.titulo}</div>
              <div className="text-xs text-ink-faint">{e.local}</div>
            </div>
            <span
              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full flex-shrink-0 ${
                e.publico ? "bg-teal/10 text-teal" : "bg-ink-faint/10 text-ink-faint"
              }`}
            >
              {e.publico ? "Público" : "Interno"}
            </span>
            {(session.user.role !== "APOIO_PEDAGOGICO" || e.criadoPorId === session.user.id) && <ApagarItemButton
              id={e.id}
              action={apagarEvento}
              confirmMessage="Apagar este evento?"
            />}
          </div>
        ))}
        {eventos.length === 0 && (
          <p className="text-sm text-ink-faint p-5">Nenhum evento ainda.</p>
        )}
      </div>
      )}

      <div className="mt-9">
        <h2 className="font-display text-xl mb-1">Galeria de eventos</h2>
        <p className="text-sm text-ink-soft mb-5">
          Fotos de eventos que já rolaram — aparecem na página pública &ldquo;Eventos&rdquo;.
        </p>
        <NovaFotoEventoForm />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {galeria.map((g) => (
            <div key={g.id} className="relative rounded-2xl overflow-hidden bg-surface border border-border">
              {g.imagemUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={g.imagemUrl} alt={g.legenda ?? "Foto de evento"} className="w-full h-32 object-cover" />
              ) : (
                <a
                  href={g.instagramUrl ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-32 flex items-center justify-center text-3xl bg-paper"
                >
                  
                </a>
              )}
              {(session.user.role !== "APOIO_PEDAGOGICO" || g.criadoPorId === session.user.id) && <div className="absolute top-1.5 right-1.5 bg-surface rounded-full shadow">
                <ApagarItemButton id={g.id} action={apagarGaleriaEvento} confirmMessage="Apagar esta foto?" label="✕" />
              </div>}
              {g.instagramUrl && (
                <a
                  href={g.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute top-1.5 left-1.5 bg-surface rounded-full w-6 h-6 flex items-center justify-center text-xs shadow"
                  title="Ver post no Instagram"
                >
                  
                </a>
              )}
              {g.legenda && (
                <div className="absolute bottom-0 inset-x-0 bg-black/50 text-white text-[11px] px-2 py-1 truncate">
                  {g.legenda}
                </div>
              )}
            </div>
          ))}
          {galeria.length === 0 && (
            <p className="text-sm text-ink-faint">Nenhuma foto adicionada ainda.</p>
          )}
        </div>
      </div>
    </div>
  );
}
