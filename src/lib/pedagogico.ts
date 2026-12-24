// Áreas que a coordenação liga e desliga para cada pessoa do apoio pedagógico.
// O que não está aqui (inscrições, usuários, dados sensíveis, links do núcleo) fica sempre bloqueado.
export const AREAS_PEDAGOGICAS = [
  { id: "turmas", rotulo: "Turmas e grade", descricao: "Vê e edita, sem apagar nem arquivar turmas", href: "/gestao/turmas", icone: "turmas" },
  { id: "estudantes", rotulo: "Estudantes", descricao: "Vê nome, turma, frequência e desempenho", href: "/gestao/estudantes", icone: "estudantes" },
  { id: "professores", rotulo: "Professores", descricao: "Só vê a lista", href: "/gestao/professores", icone: "professores" },
  { id: "frequencia", rotulo: "Frequência", descricao: "Vê e registra presença", href: "/gestao/frequencia", icone: "frequencia" },
  { id: "materiais", rotulo: "Materiais", descricao: "Cria, e só apaga o que criou", href: "/gestao/materiais", icone: "materiais" },
  { id: "monitorias", rotulo: "Monitorias", descricao: "Cria e edita, e só apaga o que criou", href: "/gestao/monitorias", icone: "monitorias" },
  { id: "simulados", rotulo: "Simulados", descricao: "Cria, edita e corrige, sem apagar", href: "/gestao/simulados", icone: "simulados" },
  { id: "questoes", rotulo: "Banco de questões", descricao: "Cria e edita, sem apagar", href: "/gestao/questoes", icone: "questoes" },
  { id: "redacao", rotulo: "Redação", descricao: "Acompanha temas, notas e correções", href: "/gestao/redacoes", icone: "redacao" },
  { id: "eventos", rotulo: "Eventos", descricao: "Cria, e só apaga o que criou", href: "/gestao/eventos", icone: "eventos" },
  { id: "avisos", rotulo: "Avisos", descricao: "Cria, e só apaga o que criou", href: "/gestao/avisos", icone: "avisos" },
] as const;

export type AreaPedagogica = (typeof AREAS_PEDAGOGICAS)[number]["id"];

export const PAPEL_PEDAGOGICO = "APOIO_PEDAGOGICO";
export const TODAS_AREAS: AreaPedagogica[] = AREAS_PEDAGOGICAS.map((a) => a.id);

export function areasValidas(ids: string[]): AreaPedagogica[] {
  return TODAS_AREAS.filter((id) => ids.includes(id));
}

// Endereços que o apoio pedagógico pode abrir; qualquer outro é negado,
// inclusive páginas criadas no futuro. Se a área está ligada, a página confere.
export function rotaDoPedagogico(pathname: string): boolean {
  if (["/gestao", "/gestao/vestibular", "/gestao/perfil", "/gestao/professores", "/gestao/drive"].includes(pathname)) return true;
  return AREAS_PEDAGOGICAS.some(
    (a) => a.id !== "professores" && (pathname === a.href || pathname.startsWith(`${a.href}/`))
  );
}
