export const PAPEL_MONITOR = "MONITOR";

// Quem pode ser responsável por uma monitoria e receber pedidos de estudantes.
export const PAPEIS_DE_MONITORIA = ["PROFESSOR", "MONITOR"] as const;
export const daMonitoria = (role: string) => (PAPEIS_DE_MONITORIA as readonly string[]).includes(role);

// Únicos endereços que o monitor abre; qualquer outro é negado, inclusive páginas futuras.
const ROTAS = ["/gestao", "/gestao/monitorias", "/gestao/solicitacoes", "/gestao/materiais", "/gestao/drive", "/gestao/perfil"];
export const rotaDoMonitor = (pathname: string) => ROTAS.includes(pathname);

// "Maria Clara da Silva" -> "Maria S.": o monitor não vê o nome completo do estudante.
export function nomeCurto(nome: string) {
  const partes = nome.trim().split(/\s+/);
  return partes.length > 1 ? `${partes[0]} ${partes[partes.length - 1][0].toUpperCase()}.` : partes[0];
}
