import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CodigoAcessoForm } from "@/components/site/CodigoAcessoForm";

export const metadata: Metadata = { title: "Criar senha | Rede Esperançar", robots: { index: false } };

export default function PrimeiroAcessoPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-10 bg-paper">
      <div className="w-full max-w-sm">
        <Link href="/" className="flex justify-center mb-8">
          <Image src="/images/logo-rede.png" alt="Rede Esperançar" width={160} height={80} className="h-11 w-auto" />
        </Link>
        <div className="bg-surface border border-border rounded-[18px] p-7 shadow-sm">
          <CodigoAcessoForm />
        </div>
        <Link href="/login" className="block text-center mt-5 text-sm font-bold text-ink-soft">
          ← Voltar para a entrada
        </Link>
      </div>
    </div>
  );
}
