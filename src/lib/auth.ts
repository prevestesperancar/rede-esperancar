import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { buscarContaPorEmail } from "@/lib/conta";
import { DURACAO_SESSAO_S, VERSAO_SESSAO, marcaDaSenha, sessaoValida } from "@/lib/sessao";

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Necessário no Vercel: sem isso, o NextAuth pode rejeitar o cookie de
  // sessão se o domínio real não bater exatamente com AUTH_URL, o que
  // aparenta um "logout" aleatório ao navegar pelo portal.
  trustHost: true,
  session: { strategy: "jwt", maxAge: DURACAO_SESSAO_S },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Senha", type: "password" },
      },
      authorize: async (credentials) => {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;
        if (!email || !password) return null;

        const user = await buscarContaPorEmail(email);
        if (!user) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.nome,
          role: user.role,
          nucleoId: user.nucleoId,
          precisaTrocarSenha: user.precisaTrocarSenha,
          marcaSenha: marcaDaSenha(user.passwordHash),
        };
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user) {
        token.role = user.role;
        token.nucleoId = user.nucleoId;
        token.precisaTrocarSenha = user.precisaTrocarSenha;
        token.versaoSessao = VERSAO_SESSAO;
        token.entrouEm = Date.now();
        token.marcaSenha = user.marcaSenha;
        return token;
      }
      if (!sessaoValida(token)) return null;

      let conta: { passwordHash: string; role: string; nucleoId: string | null } | null;
      try {
        conta = await prisma.user.findUnique({ where: { id: token.sub }, select: { passwordHash: true, role: true, nucleoId: true } });
      } catch (erro) {
        // Falha passageira do banco não pode desconectar todo mundo.
        console.error("Não foi possível conferir a sessão:", erro instanceof Error ? erro.name : "erro");
        return token;
      }
      // Conta apagada ou senha trocada depois da entrada: encerra esta sessão.
      if (!conta || token.marcaSenha !== marcaDaSenha(conta.passwordHash)) return null;
      // Papel ou núcleo alterado vale na hora, sem esperar a pessoa entrar de novo.
      token.role = conta.role;
      token.nucleoId = conta.nucleoId;
      return token;
    },
    session: async ({ session, token }) => {
      if (session.user) {
        session.user.id = token.sub as string;
        session.user.role = token.role as string;
        session.user.nucleoId = token.nucleoId as string | null;
        session.user.precisaTrocarSenha = token.precisaTrocarSenha as boolean;
      }
      return session;
    },
  },
});
