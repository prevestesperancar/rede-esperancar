import { describe, expect, it } from "vitest";
import { NUCLEO_CAMPOS_PRIVADOS, NUCLEO_CAMPOS_PUBLICOS } from "../nucleo-campos";

describe("campos do núcleo", () => {
  it("o site público não recebe nenhum link interno", () => {
    const publicos = Object.keys(NUCLEO_CAMPOS_PUBLICOS);
    for (const privado of Object.keys(NUCLEO_CAMPOS_PRIVADOS)) expect(publicos).not.toContain(privado);
  });
  it("a pasta do Drive e a planilha são privadas", () =>
    expect(NUCLEO_CAMPOS_PRIVADOS).toMatchObject({ pastaDriveUrl: true, googleSheetsUrl: true }));
});
