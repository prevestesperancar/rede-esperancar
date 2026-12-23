import { beforeAll, describe, expect, it, vi } from "vitest";
import { abrirSelo, selar } from "../bilhete";
import { menuDaGestao } from "../menus";
import { rotaDoMonitor } from "../monitor";
import { rotaDoPedagogico } from "../pedagogico";
import { diaValido, estadoDaJanela, noBrasil, nomeDeArquivo, periodoValido, periodosDoDia } from "../presenca";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
beforeAll(() => void (process.env.AUTH_SECRET = "segredo-de-teste"));

describe("presença com foto", () => {
  it("usa o dia e a hora de Brasília", () => {
    expect(noBrasil(new Date("2026-12-27T01:30:00Z"))).toEqual({ dia: "2026-12-26", semana: "sab", minutos: 22 * 60 + 30 });
    expect(noBrasil(new Date("2026-12-26T03:00:00Z"))).toEqual({ dia: "2026-12-26", semana: "sab", minutos: 0 });
  });
  const aula = (diaSemana: string, horaInicio: string, horaFim: string) => ({ diaSemana, horaInicio, horaFim });
  const curto = (p: { id: string; inicio: string; fim: string }[]) => p.map((x) => `${x.id} ${x.inicio}-${x.fim}`);
  it("sábado tem manhã e tarde, fechando 1 hora antes do fim de cada uma", () => {
    const s1 = [aula("Sábado 1", "09:00", "09:50"), aula("Sábado 1", "11:40", "12:30"), aula("Sábado 1", "13:30", "14:20"), aula("Sábado 1", "16:20", "17:10")];
    expect(curto(periodosDoDia("sab", s1, null))).toEqual(["MANHA 09:00-11:30", "TARDE 13:30-16:10"]);
    // Sábado 2 termina a manhã mais cedo: vale o término que vem antes.
    expect(curto(periodosDoDia("sab", [...s1, aula("Sábado 2", "09:00", "09:50"), aula("Sábado 2", "10:50", "11:40")], null))).toEqual(["MANHA 09:00-10:40", "TARDE 13:30-16:10"]);
    expect(periodosDoDia("seg", s1, null)).toEqual([]);
  });
  it("à noite é uma só, e período curto não fica sem presença", () => {
    expect(curto(periodosDoDia("qua", [aula("Quarta-feira", "18:30", "19:20"), aula("Quarta-feira", "20:30", "21:30")], null))).toEqual(["NOITE 18:30-20:30"]);
    expect(curto(periodosDoDia("qua", [aula("Quarta-feira", "20:25", "21:15")], null))).toEqual(["NOITE 20:25-21:05"]);
    expect(curto(periodosDoDia("qua", [aula("Quarta-feira", "19:00", "20:20")], null))).toEqual(["NOITE 19:00-19:40"]);
    expect(curto(periodosDoDia("qua", [aula("Quarta-feira", "19:00", "19:30")], null))).toEqual(["NOITE 19:00-19:30"]);
  });
  it("sem grade, usa o horário da turma e separa manhã e tarde", () => {
    expect(curto(periodosDoDia("sab", [], [{ dia: "sab", inicio: "09:00", fim: "17:00" }]))).toEqual(["MANHA 09:00-11:00", "TARDE 13:00-16:00"]);
  });
  it("abre no começo e fecha no minuto do fim", () => {
    const p = { inicio: "09:00", fim: "11:30" };
    expect([539, 540, 689, 690].map((m) => estadoDaJanela(p, m))).toEqual(["antes", "aberta", "aberta", "encerrada"]);
    expect(estadoDaJanela(null, 540)).toBe("sem-aula");
    expect(["", "MANHA", "toString", "X", null].map(periodoValido)).toEqual([true, true, false, false, false]);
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
