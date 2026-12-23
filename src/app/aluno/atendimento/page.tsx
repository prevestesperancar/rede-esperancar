import { ListaSecoes } from "@/components/aluno/ListaSecoes";

export default function AlunoAtendimentoPage() {
  return (
    <div>
      <h1 className="font-display text-2xl mb-1">Apoio</h1>
      <p className="text-sm font-semibold text-ink-soft mb-6">Conte com a gente nas matérias e fora delas</p>
      <ListaSecoes aba="/aluno/atendimento" />
    </div>
  );
}
