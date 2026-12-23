import { describe, expect, it } from "vitest";
import { abreNoNavegador, criaLaco, nomeLivre, nomeValido, tamanhoLegivel, tipoDoArquivo } from "../drive";
import { crc32, montarZip } from "../zip";
import { menuDaGestao } from "../menus";
import { rotaDoMonitor } from "../monitor";
import { rotaDoPedagogico } from "../pedagogico";

describe("drive", () => {
  it("limpa e recusa nomes perigosos", () => {
    expect(nomeValido("  Ata   de reunião.pdf ")).toBe("Ata de reunião.pdf");
    for (const n of ["", "  ", "../senha", "a\\b", "..", "foto\u202Egpj.exe", "x".repeat(181)]) expect(() => nomeValido(n), n).toThrow();
  });
  it("não repete nomes na mesma pasta", () => {
    expect(nomeLivre("foto.jpg", [])).toBe("foto.jpg");
    expect(nomeLivre("foto.jpg", ["FOTO.jpg", "foto (1).jpg"])).toBe("foto (2).jpg");
    expect(nomeLivre("Atas", ["Atas"])).toBe("Atas (1)");
  });
  it("não deixa uma pasta entrar nela mesma", () => {
    const pai: Record<string, string | null> = { a: null, b: "a", c: "b" };
    expect(criaLaco("a", "c", (i) => pai[i])).toBe(true);
    expect(criaLaco("a", "a", (i) => pai[i])).toBe(true);
    expect(criaLaco("c", "a", (i) => pai[i])).toBe(false);
    expect(criaLaco("c", null, (i) => pai[i])).toBe(false);
  });
  it("só abre no navegador o que é seguro", () => {
    expect(["image/png", "application/pdf", "text/plain", "video/mp4"].every(abreNoNavegador)).toBe(true);
    expect(["text/html", "image/svg+xml", "application/javascript", "application/xhtml+xml", null].some(abreNoNavegador)).toBe(false);
    expect(tipoDoArquivo("notas.xlsx", null)).toBe("planilha");
  });
  it("mostra tamanhos legíveis", () => {
    expect([tamanhoLegivel(500), tamanhoLegivel(1500), tamanhoLegivel(9e9)]).toEqual(["500 B", "1,5 KB", "9 GB"]);
  });
  it("monta um zip válido", async () => {
    const dados = new TextEncoder().encode("123456789");
    expect(crc32(dados)).toBe(0xcbf43926);
    const zip = new Uint8Array(await montarZip([{ caminho: "a/ção.txt", dados }]).arrayBuffer());
    expect(new DataView(zip.buffer).getUint32(0, true)).toBe(0x04034b50);
    expect(new DataView(zip.buffer).getUint32(zip.length - 22, true)).toBe(0x06054b50);
  });
  it("aparece no menu só quando está ligado, e nunca para o admin geral", () => {
    const tem = (r: string, drive: boolean) => menuDaGestao(r, { drive }).some((g) => g.itens.some((i) => i.href === "/gestao/drive"));
    for (const r of ["COORDENACAO", "PROFESSOR", "APOIO_PSICOSSOCIAL", "APOIO_PEDAGOGICO", "MONITOR"]) expect([tem(r, true), tem(r, false)]).toEqual([true, false]);
    expect(tem("ADMIN", true)).toBe(false);
    expect(rotaDoMonitor("/gestao/drive") && rotaDoPedagogico("/gestao/drive")).toBe(true);
  });
});
