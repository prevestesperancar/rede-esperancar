import { AREAS_PEDAGOGICAS } from "./pedagogico";

// Menus de cada perfil, agrupados por função. Só entram páginas que existem.
export type ItemMenu = { href: string; label: string; icon: string };
export type GrupoMenu = { titulo: string | null; itens: ItemMenu[] };

const VISAO_GERAL: GrupoMenu = {
  titulo: null,
  itens: [{ href: "/gestao", label: "Visão geral", icon: "home" }],
};

const DRIVE: ItemMenu = { href: "/gestao/drive", label: "Drive", icon: "drive" };

const COORDENACAO: GrupoMenu[] = [
  VISAO_GERAL,
  {
    titulo: "Gestão acadêmica",
    itens: [
      { href: "/gestao/inscricoes", label: "Inscrições", icon: "inscricoes" },
      { href: "/gestao/estudantes", label: "Estudantes", icon: "estudantes" },
      { href: "/gestao/turmas", label: "Turmas", icon: "turmas" },
      { href: "/gestao/professores", label: "Professores", icon: "professores" },
      { href: "/gestao/materiais", label: "Materiais", icon: "materiais" },
      { href: "/gestao/certificados", label: "Certificados", icon: "certificados" },
    ],
  },
  {
    titulo: "Pedagógico",
    itens: [
      { href: "/gestao/vestibular", label: "Vestibulares", icon: "vestibular" },
      { href: "/gestao/frequencia", label: "Frequência", icon: "frequencia" },
      { href: "/gestao/presenca", label: "Presença com foto", icon: "presenca" },
      { href: "/gestao/monitorias", label: "Monitorias", icon: "monitorias" },
      { href: "/gestao/redacoes", label: "Redação", icon: "redacao" },
      { href: "/gestao/simulados", label: "Simulados", icon: "simulados" },
      { href: "/gestao/questoes", label: "Banco de questões", icon: "questoes" },
    ],
  },
  {
    titulo: "Comunicação",
    itens: [
      { href: "/gestao/avisos", label: "Avisos", icon: "avisos" },
      { href: "/gestao/eventos", label: "Eventos", icon: "eventos" },
      { href: "/gestao/historias", label: "Histórias", icon: "historias" },
      { href: "/gestao/formularios", label: "Formulários", icon: "formularios" },
      { href: "/gestao/artes", label: "Gerar arte", icon: "artes" },
      { href: "/gestao/identidade", label: "Identidade", icon: "identidade" },
    ],
  },
  {
    titulo: "Administração",
    itens: [
      { href: "/gestao/usuarios", label: "Usuários", icon: "usuarios" },
      { href: "/gestao/perfil", label: "Configurações", icon: "config" },
    ],
  },
];

const PROFESSOR: GrupoMenu[] = [
  VISAO_GERAL,
  {
    titulo: "Minhas aulas",
    itens: [
      { href: "/gestao/monitorias", label: "Minha grade", icon: "monitorias" },
      { href: "/gestao/solicitacoes", label: "Solicitações", icon: "historias" },
      { href: "/gestao/estudantes", label: "Estudantes", icon: "estudantes" },
      { href: "/gestao/materiais", label: "Materiais", icon: "materiais" },
    ],
  },
  {
    titulo: "Pedagógico",
    itens: [
      { href: "/gestao/redacoes", label: "Redação", icon: "redacao" },
      { href: "/gestao/simulados/minhas-questoes", label: "Simulados", icon: "simulados" },
      { href: "/gestao/questoes", label: "Banco de questões", icon: "questoes" },
    ],
  },
  {
    titulo: "Comunicação",
    itens: [
      { href: "/gestao/avisos", label: "Avisos", icon: "avisos" },
      { href: "/gestao/eventos", label: "Eventos", icon: "eventos" },
    ],
  },
];

const APOIO_PSICOSSOCIAL: GrupoMenu[] = [
  VISAO_GERAL,
  {
    titulo: "Atendimento",
    itens: [
      { href: "/gestao/solicitacoes", label: "Solicitações", icon: "historias" },
      { href: "/gestao/estudantes", label: "Estudantes", icon: "estudantes" },
    ],
  },
  {
    titulo: "Acompanhamento",
    itens: [
      { href: "/gestao/vestibular", label: "Vestibulares", icon: "vestibular" },
      { href: "/gestao/frequencia", label: "Frequência", icon: "frequencia" },
      { href: "/gestao/presenca", label: "Presença com foto", icon: "presenca" },
      { href: "/gestao/simulados", label: "Simulados", icon: "simulados" },
    ],
  },
  {
    titulo: "Comunicação",
    itens: [
      { href: "/gestao/artes", label: "Gerar arte", icon: "artes" },
      { href: "/gestao/identidade", label: "Identidade", icon: "identidade" },
    ],
  },
];

const MONITOR: GrupoMenu[] = [
  VISAO_GERAL,
  {
    titulo: "Monitoria",
    itens: [
      { href: "/gestao/monitorias", label: "Minha grade", icon: "monitorias" },
      { href: "/gestao/solicitacoes", label: "Solicitações", icon: "historias" },
      { href: "/gestao/materiais", label: "Materiais", icon: "materiais" },
    ],
  },
];

export const MENU_ADMIN: ItemMenu[] = [
  { href: "/admin", label: "Núcleos", icon: "turmas" },
  { href: "/admin/usuarios", label: "Usuários", icon: "usuarios" },
  { href: "/admin/vestibulares", label: "Vestibulares", icon: "vestibular" },
  { href: "/admin/questoes", label: "Banco de questões", icon: "questoes" },
  { href: "/admin/conteudo", label: "Conteúdo do site", icon: "formularios" },
  { href: "/admin/presenca", label: "Presença com foto", icon: "presenca" },
  { href: "/gestao/perfil", label: "Meu perfil", icon: "perfil" },
];

function semVazios(grupos: GrupoMenu[]) {
  return grupos.filter((g) => g.itens.length > 0);
}

// O Drive entra logo abaixo da Visão geral, para toda a equipe do núcleo.
export function menuDaGestao(role: string, opcoes: OpcoesMenu & { drive?: boolean } = {}): GrupoMenu[] {
  const grupos = menuDoPerfil(role, opcoes);
  if (!opcoes.drive || role === "ADMIN") return grupos;
  return grupos.map((g, i) => (i === 0 ? { ...g, itens: [...g.itens, DRIVE] } : g));
}

type OpcoesMenu = { professorDeRedacao?: boolean; areasPedagogicas?: string[] };

function menuDoPerfil(
  role: string,
  { professorDeRedacao = false, areasPedagogicas = [] }: OpcoesMenu = {}
): GrupoMenu[] {
  if (role === "ADMIN") return [{ titulo: null, itens: MENU_ADMIN }];
  if (role === "APOIO_PSICOSSOCIAL") return APOIO_PSICOSSOCIAL;
  if (role === "MONITOR") return MONITOR;
  if (role === "PROFESSOR") {
    return PROFESSOR.map((g) => ({
      ...g,
      itens: g.itens.filter((i) => professorDeRedacao || i.href !== "/gestao/redacoes"),
    }));
  }
  if (role === "APOIO_PEDAGOGICO") {
    // Mesma organização da coordenação, só com as áreas ligadas para a pessoa.
    const liberados = new Set<string>([
      "/gestao",
      "/gestao/vestibular",
      ...AREAS_PEDAGOGICAS.filter((a) => areasPedagogicas.includes(a.id)).map((a) => a.href),
    ]);
    return semVazios(COORDENACAO.map((g) => ({ ...g, itens: g.itens.filter((i) => liberados.has(i.href)) })));
  }
  if (role === "COORDENACAO") return COORDENACAO;
  return [VISAO_GERAL];
}

export function itemAtivo(href: string, pathname: string): boolean {
  if (href === "/gestao" || href === "/admin") {
    return pathname === href || (href === "/admin" && pathname.startsWith("/admin/nucleos"));
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export type AbaAluno = ItemMenu & { secoes?: (ItemMenu & { descricao: string })[] };

export const ABAS_ALUNO: AbaAluno[] = [
  { href: "/aluno", label: "Início", icon: "home" },
  { href: "/aluno/turma", label: "Turma", icon: "turmas" },
  {
    href: "/aluno/estudos",
    label: "Estudos",
    icon: "materiais",
    secoes: [
      { href: "/aluno/vestibular", label: "Meu vestibular", icon: "vestibular", descricao: "Prazos, inscrições, conceitos e cotas" },
      { href: "/aluno/cronograma", label: "Plano de estudos", icon: "eventos", descricao: "O que revisar em cada dia da semana" },
      { href: "/aluno/materiais", label: "Materiais", icon: "materiais", descricao: "Apostilas, listas e conteúdos das aulas" },
      { href: "/aluno/questoes", label: "Banco de questões", icon: "questoes", descricao: "Pratique e veja seu desempenho" },
      { href: "/aluno/redacao", label: "Redação", icon: "redacao", descricao: "Envie seu texto e receba a correção" },
    ],
  },
  {
    href: "/aluno/atendimento",
    label: "Apoio",
    icon: "historias",
    secoes: [
      { href: "/aluno/monitorias", label: "Monitorias", icon: "monitorias", descricao: "Reforço fora do horário da aula" },
      { href: "/aluno/apoio", label: "Apoio psicossocial", icon: "historias", descricao: "Um espaço para conversar" },
      { href: "/aluno/reunioes", label: "Minhas reuniões", icon: "eventos", descricao: "Tudo o que você já marcou ou pediu" },
    ],
  },
  { href: "/aluno/perfil", label: "Perfil", icon: "perfil" },
];

export function abaAtiva(aba: AbaAluno, pathname: string): boolean {
  if (aba.href === "/aluno") return pathname === "/aluno";
  if (aba.href === "/aluno/perfil" && pathname.startsWith("/aluno/carteirinha")) return true;
  return itemAtivo(aba.href, pathname) || !!aba.secoes?.some((s) => itemAtivo(s.href, pathname));
}
