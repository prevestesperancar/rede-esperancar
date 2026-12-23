import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const VALIDADE_MIN = 15;
export const MAX_TENTATIVAS = 5;
export const MAX_ENVIOS_DIA = 5;
export const ESPERA_SEGUNDOS = 60;

export function gerarCodigo() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

// Um código de 6 números é fácil de adivinhar a partir de um hash comum;
// com a chave do servidor, quem visse o banco não conseguiria descobri-lo.
export function hashCodigo(userId: string, codigo: string, segredo = process.env.AUTH_SECRET) {
  if (!segredo) throw new Error("AUTH_SECRET ausente.");
  return createHmac("sha256", segredo).update(`${userId}:${codigo}`).digest("hex");
}

export function codigoConfere(userId: string, codigo: string, hash: string, segredo?: string) {
  const a = Buffer.from(hashCodigo(userId, codigo, segredo));
  const b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function diaDe(agora: Date) {
  return agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

type Ultimo = { enviadoEm: Date; enviosDia: number; diaEnvios: string } | null;

export function podeEnviar(ultimo: Ultimo, agora: Date) {
  if (!ultimo) return true;
  if (agora.getTime() - ultimo.enviadoEm.getTime() < ESPERA_SEGUNDOS * 1000) return false;
  return ultimo.diaEnvios !== diaDe(agora) || ultimo.enviosDia < MAX_ENVIOS_DIA;
}
