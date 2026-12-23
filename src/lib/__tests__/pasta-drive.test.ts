import { afterEach, describe, expect, it, vi } from "vitest";
import { conferirPastaDrive, enderecoPastaDrive } from "../pasta-drive";

const ID = "1AbCdEfGhIjKlMnOpQrStUv";
const BASE = `https://drive.google.com/drive/folders/${ID}`;

describe("enderecoPastaDrive", () => {
  it("aceita os formatos de link que o Drive gera", () => {
    expect(enderecoPastaDrive(BASE)).toBe(BASE);
    expect(enderecoPastaDrive(` ${BASE}?usp=sharing `)).toBe(BASE);
    expect(enderecoPastaDrive(`https://drive.google.com/drive/u/0/folders/${ID}`)).toBe(BASE);
    expect(enderecoPastaDrive(`${BASE}?resourcekey=0-abc&usp=sharing`)).toBe(`${BASE}?resourcekey=0-abc`);
  });
  it("recusa o que não é pasta do Drive", () => {
    for (const link of [
      "", "abc", `http://drive.google.com/drive/folders/${ID}`, `https://drive.google.com/file/d/${ID}/view`,
      `https://drive.google.com.exemplo.com/drive/folders/${ID}`, `https://exemplo.com/drive/folders/${ID}`,
      "https://drive.google.com/drive/my-drive",
    ]) expect(enderecoPastaDrive(link)).toBeNull();
  });
});

describe("conferirPastaDrive", () => {
  afterEach(() => vi.unstubAllGlobals());
  const responder = (status: number, location?: string) =>
    vi.stubGlobal("fetch", async () => new Response(null, { status, headers: location ? { location } : {} }));

  it("interpreta a resposta do Google", async () => {
    responder(200);
    expect(await conferirPastaDrive(BASE)).toBe("aberta");
    responder(302, "https://accounts.google.com/ServiceLogin?x=1");
    expect(await conferirPastaDrive(BASE)).toBe("fechada");
    responder(404);
    expect(await conferirPastaDrive(BASE)).toBe("inexistente");
    responder(429);
    expect(await conferirPastaDrive(BASE)).toBe("indisponivel");
    vi.stubGlobal("fetch", async () => { throw new Error("sem rede"); });
    expect(await conferirPastaDrive(BASE)).toBe("indisponivel");
  });
});
