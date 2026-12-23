import { describe, expect, it } from "vitest";
import { VERSAO_SESSAO, marcaDaSenha, sessaoValida } from "../sessao";

const DIA = 24 * 60 * 60 * 1000;
const agora = Date.UTC(2026, 11, 23);
const token = (dias: number) => ({ versaoSessao: VERSAO_SESSAO, entrouEm: agora - dias * DIA });

describe("sessão", () => {
  it("vale por 7 dias desde a entrada", () => {
    expect(sessaoValida(token(0), agora)).toBe(true);
    expect(sessaoValida(token(6.9), agora)).toBe(true);
    expect(sessaoValida(token(7), agora)).toBe(false);
  });
  it("recusa versão antiga ou sem data de entrada", () => {
    expect(sessaoValida({ ...token(0), versaoSessao: VERSAO_SESSAO - 1 }, agora)).toBe(false);
    expect(sessaoValida({ versaoSessao: VERSAO_SESSAO }, agora)).toBe(false);
    expect(sessaoValida({}, agora)).toBe(false);
  });
  it("muda a marca quando a senha muda, sem revelar o hash", () => {
    expect(marcaDaSenha("hash-a")).toBe(marcaDaSenha("hash-a"));
    expect(marcaDaSenha("hash-a")).not.toBe(marcaDaSenha("hash-b"));
    expect(marcaDaSenha("hash-a")).not.toContain("hash-a");
  });
});
