import { randomUUID } from "node:crypto";
import { pdfDosCertificados } from "@/lib/certificado-pdf";
import { conferirEmissao, nomesDosArquivos, preencherExtras, textoDaPessoa } from "@/lib/certificados";
import { abrirAssinaturas, dadosDoNucleo, entregarPdf, guardarDados, lerDados, quemCertifica, responderErro } from "@/lib/certificados-servidor";
import { prisma } from "@/lib/prisma";

export const maxDuration = 60;

// Baixa um certificado (?id=) ou todos os que foram emitidos juntos (?lote=).
export async function GET(request: Request) {
  const u = await quemCertifica();
  if (!u) return new Response("Não autorizado.", { status: 401 });
  const q = new URL(request.url).searchParams;
  const id = q.get("id"), lote = q.get("lote");
  if (!id && !lote) return new Response("Certificado não encontrado.", { status: 404 });
  const lista = await prisma.certificado.findMany({ where: { nucleoId: u.nucleoId, ...(id ? { id } : { lote: lote! }) }, include: { assinatura: true }, orderBy: [{ nome: "asc" }, { id: "asc" }] });
  if (!lista.length) return new Response("Certificado não encontrado.", { status: 404 });
  if (q.has("nomes")) return Response.json(lista.map((c) => c.nome), { headers: { "Cache-Control": "private, no-store" } });
  try {
    const abrir = abrirAssinaturas();
    const pdf = await pdfDosCertificados(lista.map((c) => ({ ...c, texto: preencherExtras(c.texto, lerDados(c.dados)), assinatura: abrir(c.assinatura) })), await dadosDoNucleo(u.nucleoId));
    return entregarPdf(pdf, lista.length === 1 ? nomesDosArquivos([lista[0].nome])[0].replace(/\.pdf$/, "") : `Certificados (${lista.length})`, true);
  } catch (e) {
    console.error("Certificados: PDF", (e as Error).name);
    return new Response("Não foi possível montar o PDF agora. Tente de novo.", { status: 500 });
  }
}

export async function POST(request: Request) {
  const u = await quemCertifica();
  if (!u) return responderErro("Entre de novo como coordenação para gerar certificados.", 401);
  const r = conferirEmissao(await request.json().catch(() => null));
  if ("erro" in r) return responderErro(r.erro);
  const { categoria, texto, localData, pessoas } = r.dados;
  try {
    const ids = pessoas.flatMap((p) => p.pessoaId ?? []);
    const [doNucleo, a] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: ids }, OR: [{ nucleoId: u.nucleoId }, { estudante: { matriculas: { some: { turma: { nucleoId: u.nucleoId } } } } }] },
        select: { id: true },
      }),
      prisma.assinaturaCertificado.findFirst({ where: { nucleoId: u.nucleoId, ativa: true }, orderBy: { createdAt: "desc" }, select: { id: true } }),
    ]);
    const conhecidos = new Set(doNucleo.map((x) => x.id));
    const lote = randomUUID();
    await prisma.certificado.createMany({
      data: pessoas.map((p) => ({
        nucleoId: u.nucleoId, lote, categoria, nome: p.nome, texto: textoDaPessoa(texto, p), dados: guardarDados(p.extras), localData,
        pessoaId: p.pessoaId && conhecidos.has(p.pessoaId) ? p.pessoaId : null, assinaturaId: a?.id ?? null, criadoPor: u.id,
      })),
    });
    return Response.json({ lote });
  } catch (e) {
    console.error("Certificados: emissão", (e as Error).name);
    return responderErro("Não foi possível gerar agora. Tente de novo.", 500);
  }
}

export async function DELETE(request: Request) {
  const u = await quemCertifica();
  if (!u) return responderErro("Entre de novo como coordenação para excluir.", 401);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const { count } = await prisma.certificado.deleteMany({ where: { id, nucleoId: u.nucleoId } });
  return count ? Response.json({ ok: true }) : responderErro("Certificado não encontrado.", 404);
}
