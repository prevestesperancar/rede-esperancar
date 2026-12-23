// Copia os arquivos do Vercel Blob citados no banco para o Cloudflare R2 e troca os links.
//   DATABASE_URL=... node scripts/migrar-blob-para-r2.mjs            (só mostra o que faria)
//   DATABASE_URL=... node scripts/migrar-blob-para-r2.mjs --aplicar  (copia e troca os links)
// Não apaga nada do Blob. Se qualquer cópia falhar, nenhum link é trocado.
import { config } from "dotenv";
config({ quiet: true }); // não sobrescreve a DATABASE_URL passada no comando
import { mkdirSync, writeFileSync } from "node:fs";
import pg from "pg";
import { S3Client, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";

const APLICAR = process.argv.includes("--aplicar");
const PADRAO = /https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/[^\s"'<>\\)]+/gi;
const BASE = (process.env.R2_PUBLIC_URL ?? "").replace(/\/$/, "");
const Bucket = process.env.R2_BUCKET;
if (!BASE || !Bucket) throw new Error("Configuração do R2 ausente.");

const s3 = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});
const q = (nome) => `"${nome.replaceAll('"', '""')}"`;
const novaUrl = (url) => BASE + new URL(url).pathname;

async function copiar(url) {
  const Key = decodeURIComponent(new URL(url).pathname.slice(1));
  const r = await fetch(url);
  if (!r.ok) throw new Error(`leitura no Blob respondeu ${r.status}`);
  const Body = Buffer.from(await r.arrayBuffer());
  const existente = await s3.send(new HeadObjectCommand({ Bucket, Key })).catch((e) => {
    if (e.$metadata?.httpStatusCode === 404) return null;
    throw e;
  });
  if (existente && existente.ContentLength !== Body.length) throw new Error("já existe outro arquivo no R2 com esse nome");
  if (!existente) {
    await s3.send(new PutObjectCommand({
      Bucket, Key, Body, ContentType: r.headers.get("content-type") ?? "application/octet-stream",
    }));
  }
  const conf = await fetch(novaUrl(url));
  if (!conf.ok || !Buffer.from(await conf.arrayBuffer()).equals(Body)) throw new Error("a cópia no R2 não confere");
  return Body.length;
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  const { rows: colunas } = await db.query(`
    SELECT c.table_name t, c.column_name c, c.data_type = 'ARRAY' AS lista
    FROM information_schema.columns c
    JOIN information_schema.tables b USING (table_schema, table_name)
    WHERE c.table_schema = 'public' AND b.table_type = 'BASE TABLE'
      AND (c.data_type IN ('text', 'character varying') OR c.udt_name IN ('_text', '_varchar'))`);
  const urls = new Set();
  const afetadas = [];
  for (const col of colunas) {
    const { rows } = await db.query(
      `SELECT ${q(col.c)}::text v FROM ${q(col.t)} WHERE ${q(col.c)}::text LIKE '%.public.blob.vercel-storage.com/%'`);
    if (!rows.length) continue;
    const antes = urls.size;
    for (const { v } of rows) {
      // Em listas o texto vem como {a,b}; a vírgula e a chave não fazem parte do link.
      for (const u of v.match(PADRAO) ?? []) urls.add(col.lista ? u.split(/[,}]/)[0] : u);
      if (col.lista) for (const p of v.slice(1, -1).split(",")) for (const u of p.match(PADRAO) ?? []) urls.add(u);
    }
    afetadas.push(col);
    console.log(`${col.t}.${col.c}: ${rows.length} registro(s), ${urls.size - antes} arquivo(s) novo(s)`);
  }
  console.log(`Total: ${urls.size} arquivo(s) no Blob citados no banco.`);
  if (!APLICAR) console.log("Simulação: nada foi alterado.");
  else if (urls.size) {
    let falhas = 0, bytes = 0;
    for (const u of urls) {
      try { bytes += await copiar(u); }
      catch (e) { falhas++; console.error(`FALHOU ${new URL(u).pathname}: ${e.message}`); }
    }
    console.log(`Copiados e conferidos: ${urls.size - falhas} (${(bytes / 1e6).toFixed(1)} MB). Falhas: ${falhas}.`);
    if (falhas) { process.exitCode = 1; console.error("Nenhum link foi trocado."); }
    else {
      mkdirSync("backups", { recursive: true });
      const arq = `backups/blob-para-r2-${Date.now()}.json`;
      writeFileSync(arq, JSON.stringify([...urls].map((de) => ({ de, para: novaUrl(de) })), null, 2));
      await db.query("BEGIN");
      try {
        // Links maiores primeiro, para um link que seja prefixo de outro não o corromper.
        for (const u of [...urls].sort((a, b) => b.length - a.length)) for (const col of afetadas) {
          const c = q(col.c);
          await db.query(col.lista
            ? `UPDATE ${q(col.t)} SET ${c} = array_replace(${c}, $1, $2) WHERE $1 = ANY(${c})`
            : `UPDATE ${q(col.t)} SET ${c} = replace(${c}, $1, $2) WHERE strpos(${c}, $1) > 0`, [u, novaUrl(u)]);
        }
        for (const col of afetadas) {
          const { rows } = await db.query(
            `SELECT count(*)::int n FROM ${q(col.t)} WHERE ${q(col.c)}::text LIKE '%.public.blob.vercel-storage.com/%'`);
          if (rows[0].n) throw new Error(`${col.t}.${col.c} ainda tem ${rows[0].n} link(s) do Blob`);
        }
        await db.query("COMMIT");
        console.log(`Links trocados. Lista de antes e depois em ${arq}`);
      } catch (e) { await db.query("ROLLBACK"); throw e; }
    }
  }
} finally { await db.end(); }
