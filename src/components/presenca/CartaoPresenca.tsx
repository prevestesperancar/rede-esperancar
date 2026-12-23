import Link from "next/link";
import { Camera, Check } from "lucide-react";
import { AtualizarNaHora } from "@/components/presenca/AtualizarNaHora";
import { AvisosDoCelular } from "@/components/presenca/AvisosDoCelular";
import { chavesPush } from "@/lib/push";
import type { situacaoDoEstudante } from "@/lib/presenca-servidor";

type Situacao = NonNullable<Awaited<ReturnType<typeof situacaoDoEstudante>>>;

export function CartaoPresenca({ s }: { s: Situacao }) {
  const feita = !!s.feitaEm || s.presente === true;
  const texto = feita
    ? "Presença de hoje registrada."
    : !s.autorizado
      ? "Leia e autorize o uso das fotos para registrar sua presença."
      : s.estado === "aberta"
        ? `Aberta agora, até ${s.fim}.`
        : s.estado === "antes"
          ? `Hoje abre às ${s.inicio}.`
          : s.estado === "encerrada"
            ? "A de hoje encerrou. Fale com a coordenação."
            : null;
  const agir = !feita && (!s.autorizado || s.estado === "aberta");
  return (
    <>
      <AtualizarNaHora inicio={s.inicio} fim={s.fim} />
      {texto && (
        <Link href="/aluno/presenca" className={`flex items-center gap-3.5 rounded-[18px] p-4 mb-5 ${agir ? "bg-yellow text-yellow-ink" : "bg-surface border border-border"}`}>
          <span className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 ${feita ? "bg-teal text-white" : "bg-ink text-paper"}`}>
            {feita ? <Check className="w-5 h-5" aria-hidden="true" /> : <Camera className="w-5 h-5" aria-hidden="true" />}
          </span>
          <span><span className="block font-extrabold">Presença com foto</span><span className="block text-sm font-semibold">{texto}</span></span>
        </Link>
      )}
      {s.autorizado && <AvisosDoCelular chave={chavesPush().publica} />}
    </>
  );
}
