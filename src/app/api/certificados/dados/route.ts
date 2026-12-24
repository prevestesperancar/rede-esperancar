import { MAXIMO_CAMPOS, chaveDoCampo, cpfFormatado } from "@/lib/certificados";
import { lerDados, quemCertifica, responderErro } from "@/lib/certificados-servidor";
import { lerCamposSemFormato } from "@/lib/formularios";
import { normalizarNome } from "@/lib/normalizar-nome";
import { prisma } from "@/lib/prisma";
import { decifrar } from "@/lib/sigilo";

// Procura o que o núcleo já tem de cada pessoa: cadastro, inscrição aprovada e certificados anteriores.
export async function POST(request: Request) {
  const u = await quemCertifica();
  if (!u) return responderErro("Entre de novo como coordenação.", 401);
  const b = (await request.json().catch(() => null)) as { ids?: unknown; campos?: unknown } | null;
  const textos = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max) : []);
  const ids = textos(b?.ids, 500), chaves = textos(b?.campos, MAXIMO_CAMPOS).map(chaveDoCampo);
  if (!ids.length || !chaves.length) return Response.json({});
  try {
    const [estudantes, certificados] = await Promise.all([
      prisma.estudante.findMany({
        where: { userId: { in: ids }, matriculas: { some: { turma: { nucleoId: u.nucleoId } } } },
        select: { userId: true, dataNascimento: true, documentos: true, matriculas: { where: { turma: { nucleoId: u.nucleoId } }, select: { id: true } } },
      }),
      prisma.certificado.findMany({ where: { nucleoId: u.nucleoId, pessoaId: { in: ids }, dados: { not: null } }, orderBy: { createdAt: "asc" }, select: { pessoaId: true, dados: true } }),
    ]);
    const dono = new Map(estudantes.flatMap((e) => e.matriculas.map((m) => [m.id, e.userId] as const)));
    const respostas = await prisma.formularioResposta.findMany({
      where: { matriculaId: { in: [...dono.keys()] }, formulario: { nucleoId: u.nucleoId } },
      orderBy: { createdAt: "asc" },
      select: { matriculaId: true, respostas: true, formulario: { select: { campos: true } } },
    });

    const saida: Record<string, Record<string, string>> = {};
    const guardar = (id: string, chave: string, valor: unknown) => {
      if (typeof valor !== "string" || !valor.trim() || valor.startsWith("(não foi possível")) return;
      (saida[id] ??= {})[chave] = (chave === "cpf" ? cpfFormatado(valor) : valor.trim()).slice(0, 80);
    };
    if (chaves.includes("data de nascimento")) {
      for (const e of estudantes) guardar(e.userId, "data de nascimento", e.dataNascimento?.toLocaleDateString("pt-BR", { timeZone: "UTC" }));
    }
    for (const e of estudantes) {
      const d = lerDados(e.documentos);
      for (const k of chaves) if (Object.hasOwn(d, k)) guardar(e.userId, k, d[k]);
    }
    for (const r of respostas) {
      const valores = JSON.parse(r.respostas) as Record<string, unknown>;
      for (const c of lerCamposSemFormato(r.formulario.campos)) {
        const chave = chaves.find((k) => normalizarNome(k) === normalizarNome(c.label));
        if (!chave || c.tipo === "data") continue;
        guardar(dono.get(r.matriculaId!)!, chave, decifrar(valores[c.id]));
      }
    }
    for (const c of certificados) {
      const d = lerDados(c.dados);
      for (const k of chaves) if (Object.hasOwn(d, k)) guardar(c.pessoaId!, k, d[k]);
    }
    return Response.json(saida, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("Certificados: dados", (e as Error).name);
    return responderErro("Não foi possível buscar os dados já cadastrados.", 500);
  }
}
