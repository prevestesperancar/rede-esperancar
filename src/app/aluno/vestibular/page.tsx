import { redirect } from "next/navigation";
import { AvisoCota } from "@/components/vestibular/AvisoCota";
import { MeuExame } from "@/components/vestibular/MeuExame";
import { auth } from "@/lib/auth";
import { cotaParaAvisar } from "@/lib/vestibular";
import { vestibularDoEstudante } from "@/lib/vestibular-servidor";

export default async function VestibularPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const v = await vestibularDoEstudante(session.user.id);
  const exames = (v?.exames ?? []).filter((e) => e.ativo).sort((a, b) => (a.datas.prova?.inicio ?? "").localeCompare(b.datas.prova?.inicio ?? ""));
  const alerta = v && cotaParaAvisar(v.exames, v.respostas, v.direito, v.hoje);
  return (
    <div>
      <h1 className="font-display text-3xl mb-1">Meu vestibular</h1>
      <p className="text-sm text-ink-soft mb-5">Prazos dos editais e o que você já respondeu.</p>
      {alerta && <div className="mb-4"><AvisoCota direito={v.direito} prazo={alerta.datas.cotas} /></div>}
      {v && exames.map((e) => <MeuExame key={e.id} exame={e} resposta={v.respostas.find((r) => r.exameId === e.id)} direito={v.direito} hoje={v.hoje} />)}
      {exames.length === 0 && <p className="text-sm text-ink-soft">As datas ainda não foram cadastradas. Quando saírem, aparecem aqui.</p>}
    </div>
  );
}
