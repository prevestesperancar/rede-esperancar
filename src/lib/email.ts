import nodemailer from "nodemailer";

// GMAIL_USUARIO e GMAIL_SENHA_APP ficam só nas variáveis da Vercel, nunca no código.
export function emailConfigurado() {
  return Boolean(process.env.GMAIL_USUARIO && process.env.GMAIL_SENHA_APP);
}

// Só endereços simples: evita que um e-mail malformado no cadastro vire outro destinatário.
export function emailSimples(email: string) {
  return /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(email);
}

export async function enviarEmail({ para, assunto, texto, html }: { para: string; assunto: string; texto: string; html: string }) {
  if (!emailConfigurado()) throw new Error("Envio de e-mail não configurado.");
  if (!emailSimples(para)) throw new Error("Endereço de e-mail inválido.");
  const usuario = process.env.GMAIL_USUARIO!;
  const transporte = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: usuario, pass: process.env.GMAIL_SENHA_APP!.replace(/\s/g, "") },
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  await transporte.sendMail({
    from: { name: "Rede Esperançar", address: usuario },
    to: { name: "", address: para },
    subject: assunto,
    text: texto,
    html,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}
