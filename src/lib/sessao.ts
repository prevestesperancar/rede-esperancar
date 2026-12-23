// Aumente este número para desconectar todo mundo: sessões de versões anteriores
// deixam de valer e cada pessoa precisa entrar de novo.
export const VERSAO_SESSAO = 2;

export const DIAS_SESSAO = 7;
export const DURACAO_SESSAO_S = DIAS_SESSAO * 24 * 60 * 60;

// O prazo conta a partir da entrada e não é renovado pelo uso do site.
export function sessaoValida(token: Record<string, unknown>, agora = Date.now()) {
  if (token.versaoSessao !== VERSAO_SESSAO || typeof token.entrouEm !== "number") return false;
  return agora - token.entrouEm < DURACAO_SESSAO_S * 1000;
}
