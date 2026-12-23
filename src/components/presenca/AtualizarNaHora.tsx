"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { emMinutos } from "@/lib/conflitos-grade";
import { noBrasil } from "@/lib/presenca";

// Com a página aberta, ela muda sozinha quando a presença abre e quando encerra.
export function AtualizarNaHora({ inicio, fim }: { inicio: string | null; fim: string | null }) {
  const router = useRouter();
  useEffect(() => {
    if (!inicio || !fim) return;
    const agora = new Date();
    const passou = noBrasil(agora).minutos * 60 + agora.getSeconds();
    const alarmes = [inicio, fim].map((h) => emMinutos(h) * 60 - passou).filter((s) => s > 0).map((s) => setTimeout(() => router.refresh(), (s + 1) * 1000));
    const voltou = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", voltou);
    return () => {
      alarmes.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", voltou);
    };
  }, [inicio, fim, router]);
  return null;
}
