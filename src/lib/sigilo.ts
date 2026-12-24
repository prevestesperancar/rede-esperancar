import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

// Respostas sigilosas (CPF, RG, conta) ficam cifradas no banco. A chave sai do AUTH_SECRET:
// se ele for trocado, as respostas sigilosas antigas não podem mais ser lidas.
const chave = () => Buffer.from(hkdfSync("sha256", process.env.AUTH_SECRET!, "rede-esperancar", "respostas-sigilosas-v1", 32));

export function cifrar(texto: string): { cifrado: string } {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv);
  const corpo = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return { cifrado: Buffer.concat([iv, c.getAuthTag(), corpo]).toString("base64url") };
}

export function decifrar(v: unknown): unknown {
  if (typeof v !== "object" || v === null || !("cifrado" in v)) return v;
  try {
    const b = Buffer.from(String(v.cifrado), "base64url");
    const d = createDecipheriv("aes-256-gcm", chave(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return "(não foi possível ler)";
  }
}
