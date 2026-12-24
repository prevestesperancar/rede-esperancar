import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { proximoCodigoEstudante } from "@/lib/codigo-estudante";
import { buscarContaPorEmail } from "@/lib/conta";
import { emailSimples } from "@/lib/email";
import type { Campo, Respostas } from "@/lib/formularios";
import { mesmaPessoa, perfilDaResposta } from "@/lib/inscricao-estudante";
import { dadosDaPessoa } from "@/lib/inscricoes";
import { prisma } from "@/lib/prisma";

export class ErroMatricula extends Error {}

// Senha que ninguém conhece: a pessoa cria a dela no primeiro acesso, com o código que chega por e-mail.
export const senhaTrancada = () => bcrypt.hash(randomBytes(32).toString("base64url"), 10);

type Pedido = { campos: Campo[]; respostas: Respostas; turmaId: string; nucleoId: string; passwordHash: string };

async function tentar({ campos, respostas, turmaId, nucleoId, passwordHash }: Pedido): Promise<{ matriculaId: string; nova: boolean }> {
  const pessoa = dadosDaPessoa(campos, respostas);
  const email = pessoa.email.toLowerCase();
  if (!emailSimples(email)) throw new ErroMatricula("e-mail inválido ou em branco");
  if (pessoa.nome === "Sem nome") throw new ErroMatricula("resposta sem nome");
  const perfil = perfilDaResposta(campos, respostas);
  const conta = await buscarContaPorEmail(email);

  if (conta) {
    if (conta.role !== "ESTUDANTE") throw new ErroMatricula("o e-mail já é de alguém da equipe");
    if (conta.nucleoId !== nucleoId) throw new ErroMatricula("o e-mail já tem cadastro em outro núcleo");
    if (!mesmaPessoa(conta.nome, pessoa.nome)) throw new ErroMatricula("o e-mail já é usado por outra pessoa");
  }
  const atual = conta && (await prisma.estudante.findUnique({ where: { userId: conta.id } }));
  if (!atual) {
    const novo = { ...perfil, codigo: await proximoCodigoEstudante(), status: "PRESENTE" as const, matriculas: { create: { turmaId, status: "APROVADA" as const } } };
    const e = await prisma.estudante.create({
      data: { ...novo, user: conta ? { connect: { id: conta.id } } : { create: { nome: pessoa.nome, email, telefone: pessoa.telefone || null, passwordHash, role: "ESTUDANTE", precisaTrocarSenha: true, nucleo: { connect: { id: nucleoId } } } } },
      select: { matriculas: { select: { id: true } } },
    });
    return { matriculaId: e.matriculas[0].id, nova: true };
  }

  // Já tem cadastro: completa só o que está em branco e traz de volta quem era ex-aluno.
  const faltando = Object.fromEntries(Object.entries(perfil).filter(([k, v]) => v !== undefined && atual[k as keyof typeof atual] === null));
  const chave = { estudanteId_turmaId: { estudanteId: atual.id, turmaId } };
  const antes = await prisma.matricula.findUnique({ where: chave });
  const [, m] = await prisma.$transaction([
    prisma.estudante.update({ where: { id: atual.id }, data: { ...faltando, ...(atual.arquivado ? { arquivado: false, arquivadoEm: null } : {}), ...(atual.arquivado || ["DESISTENTE", "TRANSFERIDO", "EM_AVALIACAO"].includes(atual.status) ? { status: "PRESENTE" as const } : {}) } }),
    prisma.matricula.upsert({ where: chave, update: { status: "APROVADA" }, create: { estudanteId: atual.id, turmaId, status: "APROVADA" } }),
  ]);
  return { matriculaId: m.id, nova: antes?.status !== "APROVADA" };
}

// Duas aprovações ao mesmo tempo podem disputar o mesmo e-mail ou o mesmo número de matrícula: tenta de novo.
export async function matricular(p: Pedido) {
  for (let i = 0; ; i++) {
    try {
      return await tentar(p);
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002" || i >= 4) throw e;
    }
  }
}

// Desfaz a matrícula criada por esta inscrição, a não ser que outra resposta aprovada dependa dela.
export async function desfazerMatricula(r: { id: string; matriculaId: string | null; matriculaNova: boolean }) {
  if (!r.matriculaId || !r.matriculaNova) return;
  const outra = await prisma.formularioResposta.count({ where: { matriculaId: r.matriculaId, situacao: "APROVADA", id: { not: r.id } } });
  if (outra === 0) await prisma.matricula.updateMany({ where: { id: r.matriculaId }, data: { status: "RECUSADA" } });
}
