import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role?: string;
    nucleoId?: string | null;
    precisaTrocarSenha?: boolean;
    marcaSenha?: string;
  }

  interface Session {
    user: {
      id: string;
      role: string;
      nucleoId: string | null;
      precisaTrocarSenha: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: string;
    nucleoId?: string | null;
    precisaTrocarSenha?: boolean;
    versaoSessao?: number;
    entrouEm?: number;
    marcaSenha?: string;
  }
}
