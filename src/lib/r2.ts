import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";

// Cloudflare R2 (API compatível com S3). Só roda no servidor.
const s3 = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
  },
});

const BUCKET = process.env.R2_BUCKET ?? "";
const PUBLIC_URL = (process.env.R2_PUBLIC_URL ?? "").replace(/\/$/, "");

export function urlPublica(caminho: string) {
  return `${PUBLIC_URL}/${caminho}`;
}

// Gera URL assinada (válida 10 min) pro navegador enviar o arquivo direto ao R2.
export async function prepararEnvio(pasta: string, nomeArquivo: string, contentType: string) {
  const extensao = nomeArquivo.includes(".") ? nomeArquivo.split(".").pop() : "bin";
  const caminho = `${pasta}/${randomUUID()}.${extensao}`;
  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: BUCKET, Key: caminho, ContentType: contentType }),
    { expiresIn: 600 }
  );
  return { caminho, uploadUrl, publicUrl: urlPublica(caminho) };
}

// Envio feito pelo próprio servidor (ex: importação de arquivos).
export async function enviarDoServidor(caminho: string, corpo: Buffer, contentType: string) {
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: caminho, Body: corpo, ContentType: contentType }));
  return urlPublica(caminho);
}
