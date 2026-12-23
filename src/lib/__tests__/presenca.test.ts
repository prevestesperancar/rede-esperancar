import { beforeAll, describe, expect, it, vi } from "vitest";
import { abrirSelo, selar } from "../bilhete";
import { menuDaGestao } from "../menus";
import { rotaDoMonitor } from "../monitor";
import { rotaDoPedagogico } from "../pedagogico";
import { diaValido, estadoDaJanela, fimDaJanela, inicioNoDia, noBrasil, nomeDeArquivo } from "../presenca";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
beforeAll(() => void (process.env.AUTH_SECRET = "segredo-de-teste"));

describe("presença com foto", () => {
  it("usa o dia e a hora de Brasília", () => {
    expect(noBrasil(new Date("2026-12-27T01:30:00Z"))).toEqual({ dia: "2026-12-26", semana: "sab", minutos: 22 * 60 + 30 });
    expect(noBrasil(new Date("2026-12-26T03:00:00Z"))).toEqual({ dia: "2026-12-26", semana: "sab", minutos: 0 });
  });
  it("abre na primeira aula do dia, com os dois sábados valendo", () => {
    const aulas = [{ diaSemana: "Sábado 1", horaInicio: "10:00" }, { diaSemana: "Sábado 2", horaInicio: "09:00" }, { diaSemana: "Quarta-feira", horaInicio: "18:30" }];
    expect(inicioNoDia("sab", aulas, null)).toBe("09:00");
    expect(inicioNoDia("qua", aulas, null)).toBe("18:30");
    expect(inicioNoDia("seg", aulas, [{ dia: "seg", inicio: "08:00", fim: "09:00" }])).toBeNull();
    expect(inicioNoDia("seg", [], [{ dia: "seg", inicio: "08:00", fim: "09:00" }])).toBe("08:00");
  });
  it("fica aberta exatamente 20 minutos", () => {
    expect([539, 540, 559, 560].map((m) => estadoDaJanela("09:00", m))).toEqual(["antes", "aberta", "aberta", "encerrada"]);
    expect(estadoDaJanela(null, 540)).toBe("sem-aula");
    expect(fimDaJanela("09:50")).toBe("10:10");
  });
  it("recusa dias inventados e limpa nomes", () => {
    expect(["2026-12-26", "2026-02-30", "26/12/2026", "2026-13-01"].map(diaValido)).toEqual([true, false, false, false]);
    expect(nomeDeArquivo("Ana / Bia\\..")).toBe("Ana - Bia-..");
  });
  it("não aceita bilhete alterado nem de outro uso", () => {
    const b = selar("presenca", { a: 1 });
    expect(abrirSelo("presenca", b)).toEqual({ a: 1 });
    expect(abrirSelo("drive", b)).toBeNull();
    expect(abrirSelo("presenca", `x${b}`)).toBeNull();
  });
  it("só chama os serviços oficiais de aviso", async () => {
    const { chavesPush, enderecoPushValido } = await import("../push");
    expect(enderecoPushValido("https://fcm.googleapis.com/fcm/send/abc") && enderecoPushValido("https://web.push.apple.com/abc")).toBe(true);
    for (const e of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.mau.com/x", "https://localhost/x", "https://a@fcm.googleapis.com/x", "https://maupush.apple.com/x", "x"]) expect(enderecoPushValido(e), e).toBe(false);
    expect([chavesPush().publica.length, chavesPush().privada.length]).toEqual([87, 43]);
  });
  it("só coordenação e apoio psicossocial têm a página", () => {
    const tem = (r: string) => menuDaGestao(r, { areasPedagogicas: ["frequencia"] }).some((g) => g.itens.some((i) => i.href === "/gestao/presenca"));
    expect(["COORDENACAO", "APOIO_PSICOSSOCIAL", "APOIO_PEDAGOGICO", "PROFESSOR", "MONITOR"].map(tem)).toEqual([true, true, false, false, false]);
    expect(rotaDoMonitor("/gestao/presenca") || rotaDoPedagogico("/gestao/presenca")).toBe(false);
  });
});
