import Image from "next/image";
import Link from "next/link";
import { logout } from "@/actions/auth";
import { AdminNav } from "@/components/admin/AdminNav";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper">
      <header className="flex items-center justify-between flex-wrap gap-3 px-8 py-5 border-b border-border">
        <Link href="/admin" className="flex items-center gap-2.5">
          <Image src="/images/logo-icon.png" alt="Rede Esperançar" width={160} height={80} className="h-9 w-auto" />
          <span className="font-display text-base">Rede Esperançar — Admin</span>
        </Link>
        <nav className="flex items-center flex-wrap gap-1 text-sm font-bold text-ink-soft">
          <AdminNav />
          <form action={logout}>
            <button type="submit" className="px-3 py-2 hover:text-ink">
              Sair
            </button>
          </form>
        </nav>
      </header>
      <main className="p-8">{children}</main>
    </div>
  );
}
