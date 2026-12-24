// O que o site público mostra como aberto: sempre a partir dos formulários que a coordenação abriu.
export type FormularioAberto = { id: string; titulo: string; inscricao: string | null };
type Turma = { capacidade: number; _count: { matriculas: number } };

export const FORMULARIOS_ABERTOS = {
  where: { ativo: true, inscricao: { not: null } },
  select: { id: true, titulo: true, inscricao: true },
  orderBy: { createdAt: "desc" },
} as const;

export function inscricoesAbertas(formularios: FormularioAberto[], turmas: Turma[]) {
  const estudantes = formularios.filter((f) => f.inscricao === "ESTUDANTES");
  return {
    estudantes,
    voluntarios: formularios.filter((f) => f.inscricao === "VOLUNTARIOS"),
    // Sem formulário aberto, vale a inscrição direta nas turmas ativas com vaga.
    turmas: estudantes.length === 0 && turmas.some((t) => t._count.matriculas < t.capacidade),
  };
}
export type Abertas = ReturnType<typeof inscricoesAbertas>;
export const temVaga = (a: Abertas) => a.estudantes.length > 0 || a.turmas;
