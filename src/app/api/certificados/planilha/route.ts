import { guardarDados, lerDados, quemCertifica, responderErro } from "@/lib/certificados-servidor";
import { abrirPlanilha } from "@/lib/planilha-google";
import { acharDocumentos, lerLinhas } from "@/lib/planilha-documentos";
import { prisma } from "@/lib/prisma";

export const maxDuration = 60;

// Traz CPF e RG da planilha de inscrição do núcleo para os alunos ativos, já cifrados.
// Os números não voltam para o navegador: só quantos foram achados e os nomes de quem falta.
export async function POST() {
  const u = await quemCertifica();
  if (!u) return responderErro("Entre de novo como coordenação.", 401);
  try {
    const nucleo = await prisma.nucleo.findUnique({ where: { id: u.nucleoId }, select: { googleSheetsUrl: true } });
    if (!nucleo?.googleSheetsUrl) return responderErro("Este núcleo não tem planilha de inscrição cadastrada.");
    const abas = await abrirPlanilha(nucleo.googleSheetsUrl);
    if (!abas) return responderErro("O site não conseguiu abrir a planilha. Se ela já foi fechada para o link, cole as colunas Nome, CPF e RG ao lado.");
    const linhas = lerLinhas(abas);
    if (!linhas.length) return responderErro("Não achei colunas com os títulos Nome completo, CPF e RG na planilha.");
    const alunos = await prisma.estudante.findMany({
      where: { arquivado: false, matriculas: { some: { status: "APROVADA", turma: { nucleoId: u.nucleoId } } } },
      select: { id: true, documentos: true, user: { select: { nome: true, email: true } } },
    });
    const semCpf: string[] = [], semRg: string[] = [];
    const mudancas = alunos.flatMap((a) => {
      const novos = acharDocumentos(linhas, a.user), todos = { ...lerDados(a.documentos), ...novos };
      if (!todos.cpf) semCpf.push(a.user.nome);
      if (!todos.rg) semRg.push(a.user.nome);
      return Object.keys(novos).length ? [prisma.estudante.update({ where: { id: a.id }, data: { documentos: guardarDados(todos) }, select: { id: true } })] : [];
    });
    await prisma.$transaction(mudancas);
    return Response.json({ total: alunos.length, semCpf, semRg });
  } catch (e) {
    console.error("Certificados: planilha", (e as Error).name);
    return responderErro("Não foi possível buscar na planilha agora. Tente de novo.", 500);
  }
}
