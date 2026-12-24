import { pdfDosCertificados } from "@/lib/certificado-pdf";
import { conferirEmissao, preencherExtras, textoDaPessoa } from "@/lib/certificados";
import { abrirAssinaturas, dadosDoNucleo, entregarPdf, quemCertifica, responderErro } from "@/lib/certificados-servidor";
import { prisma } from "@/lib/prisma";

// Mostra o certificado da primeira pessoa, sem guardar nada.
export async function POST(request: Request) {
  const u = await quemCertifica();
  if (!u) return responderErro("Entre de novo como coordenação para ver a prévia.", 401);
  const r = conferirEmissao(await request.json().catch(() => null));
  if ("erro" in r) return responderErro(r.erro);
  try {
    const [nucleo, a] = await Promise.all([
      dadosDoNucleo(u.nucleoId),
      prisma.assinaturaCertificado.findFirst({ where: { nucleoId: u.nucleoId, ativa: true }, orderBy: { createdAt: "desc" } }),
    ]);
    const p = r.dados.pessoas[0];
    return entregarPdf(await pdfDosCertificados([{ nome: p.nome, texto: preencherExtras(textoDaPessoa(r.dados.texto, p), p.extras), localData: r.dados.localData, assinatura: abrirAssinaturas()(a) }], nucleo), "previa", false);
  } catch (e) {
    console.error("Certificados: prévia", (e as Error).name);
    return responderErro("Não foi possível montar a prévia agora. Tente de novo.", 500);
  }
}
