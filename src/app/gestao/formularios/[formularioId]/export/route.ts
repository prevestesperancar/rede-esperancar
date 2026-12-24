import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { criarPlanilhaComCabecalho, zebrarLinhas } from "@/lib/excel";
import { getFormularioDetalhe } from "@/lib/queries/formularios";
import { ehArquivo, lerCamposSemFormato, textoDaResposta } from "@/lib/formularios";
import { lerRespostas } from "@/lib/formularios-servidor";

const PERMITIDOS = ["COORDENACAO", "ADMIN"];

export async function GET(req: Request, { params }: { params: Promise<{ formularioId: string }> }) {
  const { formularioId } = await params;
  const session = await auth();
  if (!session?.user?.nucleoId || session.user.precisaTrocarSenha || !PERMITIDOS.includes(session.user.role)) return new NextResponse("Não autorizado.", { status: 401 });
  const f = await getFormularioDetalhe(formularioId, session.user.nucleoId);
  if (!f) return new NextResponse("Formulário não encontrado.", { status: 404 });

  const campos = lerCamposSemFormato(f.campos).filter((c) => c.tipo !== "secao");
  const { workbook, sheet, primeiraLinhaDeDados, corFaixa } = await criarPlanilhaComCabecalho({
    titulo: f.titulo,
    subtitulo: `${f.respostas.length} resposta(s)`,
    colunas: [{ header: "Enviado em", width: 20 }, ...campos.map((c) => ({ header: c.removido ? `${c.label} (pergunta excluída)` : c.label, width: 28 }))],
  });
  const origem = new URL(req.url).origin;
  for (const r of f.respostas) {
    const dados = lerRespostas(r.respostas);
    sheet.addRow([
      r.createdAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
      ...campos.map((c) => {
        const v = dados[c.id];
        // O endereço do anexo só abre para quem está com o login da coordenação.
        return ehArquivo(v) ? { text: v.nome, hyperlink: `${origem}/gestao/formularios/${f.id}/arquivo/${r.id}/${c.id}` } : textoDaResposta(v);
      }),
    ]);
  }
  zebrarLinhas(sheet, primeiraLinhaDeDados, primeiraLinhaDeDados + f.respostas.length - 1, corFaixa);
  const nome = f.titulo.normalize("NFD").replace(/[^a-z0-9]+/gi, "-").slice(0, 80) || "formulario";
  return new NextResponse(Buffer.from(await workbook.xlsx.writeBuffer()), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${nome}.xlsx"`, "Cache-Control": "private, no-store" },
  });
}
