"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { buscarContaPorEmail } from "@/lib/conta";
import { validarSenhaForte } from "@/lib/senha";
import { emailConfigurado, emailSimples, enviarEmail } from "@/lib/email";
import { MAX_TENTATIVAS, VALIDADE_MIN, codigoConfere, diaDe, gerarCodigo, hashCodigo, podeEnviar } from "@/lib/codigo-acesso";

export type EstadoCodigo = { etapa: "email" | "codigo"; email: string; erro?: string };

const ERRO_CODIGO = "Código incorreto ou vencido. Confira o e-mail ou peça um código novo.";

async function enviarCodigo(email: string) {
  const conta = await buscarContaPorEmail(email);
  if (!conta || !emailSimples(conta.email)) return;

  const agora = new Date();
  const ultimo = await prisma.codigoAcesso.findUnique({ where: { userId: conta.id } });
  if (!podeEnviar(ultimo, agora)) return;

  const codigo = gerarCodigo();
  const hoje = diaDe(agora);
  const dados = {
    codigoHash: hashCodigo(conta.id, codigo),
    expiraEm: new Date(agora.getTime() + VALIDADE_MIN * 60_000),
    tentativas: 0,
    enviadoEm: agora,
    diaEnvios: hoje,
    enviosDia: ultimo?.diaEnvios === hoje ? ultimo.enviosDia + 1 : 1,
  };
  await prisma.codigoAcesso.upsert({
    where: { userId: conta.id },
    update: dados,
    create: { userId: conta.id, ...dados },
  });

  await enviarEmail({
    para: conta.email,
    assunto: "Seu código de acesso à Rede Esperançar",
    texto: `Seu código é ${codigo}. Ele vale por ${VALIDADE_MIN} minutos.\n\nUse o código para criar a sua senha no portal. Não passe este código para ninguém.\n\nSe você não pediu, ignore este e-mail.`,
    html: `<div style="font-family:Arial,sans-serif;color:#14161f;max-width:440px"><p>Use este código para criar a sua senha no portal da Rede Esperançar:</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:20px 0">${codigo}</p><p>Ele vale por ${VALIDADE_MIN} minutos. Não passe este código para ninguém.</p><p style="color:#666">Se você não pediu, ignore este e-mail.</p></div>`,
  });
}

export async function pedirCodigo(_estado: EstadoCodigo, formData: FormData): Promise<EstadoCodigo> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!emailConfigurado()) return { etapa: "email", email, erro: "O envio de códigos ainda não está disponível. Fale com a coordenação." };
  if (!emailSimples(email)) return { etapa: "email", email, erro: "Digite um e-mail válido." };

  // Depois da resposta e sem dizer se a conta existe: ninguém descobre por aqui quem é estudante.
  after(async () => {
    try {
      await enviarCodigo(email);
    } catch (erro) {
      console.error("Falha ao enviar código de acesso:", erro instanceof Error ? erro.message : "erro desconhecido");
    }
  });
  return { etapa: "codigo", email };
}

export async function criarSenhaComCodigo(estado: EstadoCodigo, formData: FormData): Promise<EstadoCodigo> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const codigo = String(formData.get("codigo") ?? "").replace(/\D/g, "");
  const senha = String(formData.get("senha") ?? "");
  const falha = (erro: string): EstadoCodigo => ({ etapa: "codigo", email: email || estado.email, erro });

  if (codigo.length !== 6) return falha("Digite os 6 números do código.");
  const erroSenha = validarSenhaForte(senha);
  if (erroSenha) return falha(erroSenha);
  if (senha !== String(formData.get("confirmacao") ?? "")) return falha("As duas senhas estão diferentes.");

  const conta = await buscarContaPorEmail(email);
  if (!conta) return falha(ERRO_CODIGO);

  // Conta a tentativa antes de conferir, para que pedidos simultâneos não passem do limite.
  const tentativa = await prisma.codigoAcesso.updateMany({
    where: { userId: conta.id, expiraEm: { gt: new Date() }, tentativas: { lt: MAX_TENTATIVAS } },
    data: { tentativas: { increment: 1 } },
  });
  if (tentativa.count !== 1) return falha(ERRO_CODIGO);

  const registro = await prisma.codigoAcesso.findUnique({ where: { userId: conta.id } });
  if (!registro || !codigoConfere(conta.id, codigo, registro.codigoHash)) return falha(ERRO_CODIGO);

  const passwordHash = await bcrypt.hash(senha, 10);
  const salvou = await prisma.$transaction(async (tx) => {
    // Vencer o código (em vez de apagar) impede reuso e preserva o limite diário de envios.
    const usado = await tx.codigoAcesso.updateMany({
      where: { userId: conta.id, codigoHash: registro.codigoHash, expiraEm: { gt: new Date() } },
      data: { expiraEm: new Date(0) },
    });
    if (usado.count !== 1) return false;
    await tx.user.update({ where: { id: conta.id }, data: { passwordHash, precisaTrocarSenha: false } });
    return true;
  });
  if (!salvou) return falha(ERRO_CODIGO);

  redirect("/login?senha=criada");
}
