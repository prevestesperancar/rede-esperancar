import { createHmac, timingSafeEqual } from "node:crypto";

// Dados que passam pelo navegador e voltam: a assinatura garante que ninguém mexeu.
const assinar = (uso: string, corpo: string) => createHmac("sha256", `${uso}:${process.env.AUTH_SECRET}`).update(corpo).digest("base64url");

export function selar(uso: string, dados: object) {
  const corpo = Buffer.from(JSON.stringify(dados)).toString("base64url");
  return `${corpo}.${assinar(uso, corpo)}`;
}

export function abrirSelo<T>(uso: string, texto: string): T | null {
  const [corpo = "", marca = ""] = texto.split(".");
  const certa = Buffer.from(assinar(uso, corpo));
  const dada = Buffer.from(marca);
  if (certa.length !== dada.length || !timingSafeEqual(certa, dada)) return null;
  return JSON.parse(Buffer.from(corpo, "base64url").toString()) as T;
}
