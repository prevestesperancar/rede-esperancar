import {
  CopyObjectCommand, DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { abreNoNavegador } from "@/lib/drive";

// Espaço fechado do Drive: não tem endereço público. Tudo sai por endereço
// assinado, que vence em minutos, depois que o servidor confere a permissão.
const BUCKET = process.env.R2_DRIVE_BUCKET || "esperancar-drive";

const s3 = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
  credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "" },
});

export const chaveMini = (chave: string) => `${chave}.mini`;

export const enderecoDeEnvio = (chave: string, mime: string) =>
  getSignedUrl(s3, new PutObjectCommand({ Bucket: BUCKET, Key: chave, ContentType: mime }), { expiresIn: 3600 });

export function enderecoDeLeitura(chave: string, nome: string, mime: string | null, baixar: boolean) {
  const inline = !baixar && abreNoNavegador(mime);
  const tipo = mime === "text/plain" ? "text/plain; charset=utf-8" : mime;
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: chave,
      ResponseContentType: inline || mime === "image/svg+xml" ? (tipo ?? undefined) : "application/octet-stream",
      ResponseContentDisposition: `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(nome).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
      ResponseCacheControl: "private, max-age=300",
    }),
    { expiresIn: 300 }
  );
}

export const guardarObjeto = (chave: string, corpo: Buffer, mime: string) =>
  s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: chave, Body: corpo, ContentType: mime }));

// Tamanho real do que chegou; null se o envio não terminou.
export async function tamanhoReal(chave: string): Promise<number | null> {
  try {
    return (await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: chave }))).ContentLength ?? 0;
  } catch (e) {
    if ((e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return null;
    throw e;
  }
}

// Confere pelo começo do arquivo o que ele é de verdade.
export async function formatoReal(chave: string): Promise<"image/jpeg" | "image/png" | "application/pdf" | null> {
  const r = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: chave, Range: "bytes=0-7" }));
  const inicio = Buffer.from((await r.Body?.transformToByteArray()) ?? []).toString("latin1");
  if (inicio.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (inicio.startsWith("\x89PNG")) return "image/png";
  return inicio.startsWith("%PDF-") ? "application/pdf" : null;
}
export const ehJpeg = async (chave: string) => (await formatoReal(chave)) === "image/jpeg";

export async function listarObjetos(prefixo: string) {
  const r = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefixo, MaxKeys: 1000 }));
  return (r.Contents ?? []).map((o) => ({ chave: o.Key!, tamanho: o.Size ?? 0, quando: o.LastModified?.getTime() ?? 0 }));
}

export const copiarObjeto = (de: string, para: string) =>
  s3.send(new CopyObjectCommand({ Bucket: BUCKET, Key: para, CopySource: `${BUCKET}/${de.split("/").map(encodeURIComponent).join("/")}` }));

export async function apagarObjetos(chaves: string[]) {
  const todas = chaves.flatMap((c) => [c, chaveMini(c)]);
  for (let i = 0; i < todas.length; i += 1000) {
    const r = await s3.send(new DeleteObjectsCommand({ Bucket: BUCKET, Delete: { Quiet: true, Objects: todas.slice(i, i + 1000).map((Key) => ({ Key })) } }));
    if (r.Errors?.length) console.error("Drive: sobras no armazenamento", r.Errors.length);
  }
}

// O menu só aparece quando o espaço fechado existe e a chave do site alcança ele.
let ultima: { quando: number; resposta: Promise<boolean> } | null = null;
let ligado = false;

async function consultar() {
  if (!process.env.R2_ENDPOINT || !process.env.R2_ACCESS_KEY_ID) return false;
  try {
    await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, MaxKeys: 1 }), { abortSignal: AbortSignal.timeout(4000) });
    return (ligado = true);
  } catch {
    return false; // Ainda não criado ou fora do ar.
  }
}

export async function driveLigado(): Promise<boolean> {
  if (ligado) return true;
  if (!ultima || Date.now() - ultima.quando > 30_000) ultima = { quando: Date.now(), resposta: consultar() };
  return ultima.resposta;
}
