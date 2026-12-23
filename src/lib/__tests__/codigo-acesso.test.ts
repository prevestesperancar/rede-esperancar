import { describe, expect, it } from "vitest";
import { MAX_ENVIOS_DIA, codigoConfere, diaDe, gerarCodigo, hashCodigo, podeEnviar } from "../codigo-acesso";
import { emailSimples } from "../email";

describe("código de acesso", () => {
  it("tem sempre 6 números", () => {
    for (let i = 0; i < 200; i++) expect(gerarCodigo()).toMatch(/^\d{6}$/);
  });
  it("só confere com a mesma pessoa e o mesmo código", () => {
    const h = hashCodigo("a", "012345", "s");
    expect(h).not.toContain("012345");
    expect(codigoConfere("a", "012345", h, "s")).toBe(true);
    expect(codigoConfere("a", "012346", h, "s")).toBe(false);
    expect(codigoConfere("b", "012345", h, "s")).toBe(false);
  });
  it("limita reenvio e total por dia", () => {
    const agora = new Date("2026-12-23T15:00:00Z");
    const antes = (s: number) => new Date(agora.getTime() - s * 1000);
    expect(podeEnviar(null, agora)).toBe(true);
    expect(podeEnviar({ enviadoEm: antes(30), enviosDia: 1, diaEnvios: diaDe(agora) }, agora)).toBe(false);
    expect(podeEnviar({ enviadoEm: antes(90), enviosDia: 1, diaEnvios: diaDe(agora) }, agora)).toBe(true);
    expect(podeEnviar({ enviadoEm: antes(90), enviosDia: MAX_ENVIOS_DIA, diaEnvios: diaDe(agora) }, agora)).toBe(false);
    expect(podeEnviar({ enviadoEm: antes(90000), enviosDia: MAX_ENVIOS_DIA, diaEnvios: "2026-12-22" }, agora)).toBe(true);
  });
  it("recusa endereços que poderiam desviar o e-mail", () => {
    expect(emailSimples("ana.silva+x@gmail.com")).toBe(true);
    for (const e of ["a@b.com,c@d.com", "a@b.com;c@d.com", "<a@b.com>", "a(x)@b.com", "a@b.com\nBcc: c@d.com", '"a>"@b.com', "a@b"]) expect(emailSimples(e), e).toBe(false);
  });
});
