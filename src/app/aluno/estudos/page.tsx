import { ListaSecoes } from "@/components/aluno/ListaSecoes";

export default function AlunoEstudosPage() {
  return (
    <div>
      <h1 className="font-display text-2xl mb-1">Estudos</h1>
      <p className="text-sm font-semibold text-ink-soft mb-6">Tudo para estudar no seu ritmo</p>
      <ListaSecoes aba="/aluno/estudos" />
    </div>
  );
}
