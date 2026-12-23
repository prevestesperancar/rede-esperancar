import Image from "next/image";
import Link from "next/link";
import { emailConfigurado } from "@/lib/email";
import { LoginForm } from "@/components/site/LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  const { senha } = await searchParams;

  return (
    <div className="min-h-screen flex items-center justify-center px-6 bg-paper">
      <div className="w-full max-w-sm">
        <Link href="/" className="flex items-center gap-2.5 justify-center mb-8">
          <Image
            src="/images/logo-rede.png"
            alt="Rede Esperançar"
            width={160} height={80} className="h-9 w-auto"
          />
          <span className="font-display text-lg tracking-tight">
            Rede Esperançar
          </span>
        </Link>
        <div className="bg-surface border border-border rounded-[18px] p-7 shadow-sm">
          <h1 className="font-display text-xl mb-1">Bora esperançar?</h1>
          <p className="text-sm text-ink-soft mb-6">
            Entre com seu e-mail e senha para acessar o portal.
          </p>
          {senha === "criada" && (
            <p role="status" className="mb-5 rounded-xl bg-teal/10 text-teal text-sm font-semibold px-4 py-3">
              Senha criada! Agora é só entrar.
            </p>
          )}
          <LoginForm />
          {emailConfigurado() && (
            <Link href="/primeiro-acesso" className="block text-center mt-5 text-sm font-bold text-terracotta">
              Primeiro acesso ou esqueci a senha
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
