import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, GraduationCap, Plus, Users } from "lucide-react";
import { apagarFormulario, copiarFormulario, criarFormulario } from "@/actions/formularios";
import { AbrirFechar } from "@/components/formularios/AbrirFechar";
import { ApagarItemButton } from "@/components/gestao/ApagarItemButton";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { auth } from "@/lib/auth";
import { MODELOS } from "@/lib/formularios-modelos";
import { getFormulariosDoNucleo } from "@/lib/queries/formularios";
import { getNucleoNome } from "@/lib/queries/gestao";

const PERMITIDOS = ["COORDENACAO", "ADMIN"];
const NOVOS = [
  { id: "branco", nome: "Em branco", resumo: "Comece do zero.", Icone: Plus },
  { id: "estudantes", ...MODELOS.estudantes, Icone: GraduationCap },
  { id: "voluntarios", ...MODELOS.voluntarios, Icone: Users },
  { id: "atividade", ...MODELOS.atividade, Icone: CalendarDays },
];

export default async function FormulariosPage() {
  const session = await auth();
  if (!session?.user?.nucleoId) redirect("/login");
  if (!PERMITIDOS.includes(session.user.role)) redirect("/gestao");
  const [formularios, nucleoNome] = await Promise.all([getFormulariosDoNucleo(session.user.nucleoId), getNucleoNome(session.user.nucleoId)]);

  return (
    <div>
      <CabecalhoNucleo nome={nucleoNome} />
      <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight mb-6">Formulários</h1>

      <h2 className="font-extrabold text-[15px] mb-3">Criar um formulário</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-9">
        {NOVOS.map(({ id, nome, resumo, Icone }) => (
          <form key={id} action={criarFormulario.bind(null, id)} className="contents">
            <button type="submit" className="flex flex-col text-left bg-surface border border-border rounded-[14px] overflow-hidden hover:border-yellow transition-colors">
              <span className="flex w-full h-20 items-center justify-center bg-yellow/15 border-t-[6px] border-yellow"><Icone className="w-8 h-8 text-ink" aria-hidden="true" /></span>
              <span className="block p-4">
                <span className="block font-bold text-sm">{nome}</span>
                <span className="block text-xs text-ink-soft mt-1">{resumo}</span>
              </span>
            </button>
          </form>
        ))}
      </div>

      <h2 className="font-extrabold text-[15px] mb-3">Seus formulários</h2>
      <div className="flex flex-col gap-3">
        {formularios.map((f) => (
          <div key={f.id} className="bg-surface border border-border rounded-[14px] p-4 sm:px-5 flex items-center justify-between gap-x-6 gap-y-3 flex-wrap">
            <Link href={`/gestao/formularios/${f.id}`} className="min-w-0 flex-1 basis-60 hover:text-terracotta">
              <span className="block font-bold text-sm break-words">{f.titulo}</span>
              <span className="block text-xs text-ink-soft mt-0.5">{f._count.respostas === 1 ? "1 resposta" : `${f._count.respostas} respostas`}</span>
            </Link>
            <AbrirFechar formularioId={f.id} ativo={f.ativo} />
            <div className="flex items-center gap-4">
              <Link href={`/gestao/formularios/${f.id}`} className="text-xs font-bold text-terracotta">Editar</Link>
              <Link href={`/gestao/formularios/${f.id}?aba=respostas`} className="text-xs font-bold text-terracotta">Respostas</Link>
              <form action={copiarFormulario.bind(null, f.id)}><button type="submit" className="text-xs font-bold text-ink-soft hover:text-ink">Fazer cópia</button></form>
              <ApagarItemButton id={f.id} action={apagarFormulario} confirmMessage={`Apagar “${f.titulo}” e todas as respostas (${f._count.respostas}), com os arquivos anexados, também nas pastas dos estudantes no Drive? Não dá para desfazer.`} />
            </div>
          </div>
        ))}
        {formularios.length === 0 && <p className="text-sm text-ink-soft">Nenhum formulário ainda. Escolha um modelo acima.</p>}
      </div>
    </div>
  );
}
