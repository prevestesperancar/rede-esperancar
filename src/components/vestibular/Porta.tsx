import { logout } from "@/actions/auth";
import { Pergunta } from "@/components/vestibular/Pergunta";
import { nomeDoExame, type Direito, type Etapa, type Exame, type Resposta } from "@/lib/vestibular";

// Fica no lugar do portal até o estudante responder o que as datas dos editais pedem.
export function Porta({ pendentes, respostas, direito, hoje }: { pendentes: { exame: Exame; etapa: Etapa }[]; respostas: Resposta[]; direito: Direito; hoje: string }) {
  const { exame, etapa } = pendentes[0];
  return (
    <main className="pb-10">
      <span aria-hidden="true" className="block h-1.5 w-12 rounded-full bg-yellow mb-4" />
      <h1 className="font-display text-3xl leading-tight mb-2">Antes de continuar</h1>
      <p className="text-sm text-ink-soft mb-6">
        Responda para liberar o app. Assim a coordenação e o apoio do seu pré acompanham os prazos com você.
        {pendentes.length > 1 && <b className="block mt-1 text-ink">Faltam {pendentes.length} respostas.</b>}
      </p>
      <p className="text-sm font-extrabold text-teal mb-3">{nomeDoExame(exame)}</p>
      <Pergunta key={`${exame.id}-${etapa}`} exame={exame} etapa={etapa} resposta={respostas.find((r) => r.exameId === exame.id)} direito={direito} hoje={hoje} />
      <form action={logout} className="mt-8 text-center"><button type="submit" className="text-sm font-bold text-ink-soft underline">Sair da conta</button></form>
    </main>
  );
}
