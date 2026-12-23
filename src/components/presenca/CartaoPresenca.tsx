import Link from "next/link";
import { Camera, Check } from "lucide-react";
import { AtualizarNaHora } from "@/components/presenca/AtualizarNaHora";
import { AvisosDoCelular } from "@/components/presenca/AvisosDoCelular";
import { chavesPush } from "@/lib/push";
import type { situacaoDoEstudante } from "@/lib/presenca-servidor";

type Situacao = NonNullable<Awaited<ReturnType<typeof situacaoDoEstudante>>>;

export function CartaoPresenca({ s }: { s: Situacao }) {
  const { atual } = s;
  const feita = !!atual?.feita;
  const texto = !s.autorizado
    ? "Leia e autorize o uso das fotos para registrar sua presença."
    : !atual
      ? null
      : feita
        ? `Presença da ${atual.nome} registrada.`
        : atual.estado === "aberta"
          ? `A da ${atual.nome} está aberta até ${atual.fim}.`
          : atual.estado === "antes"
            ? `A da ${atual.nome} abre às ${atual.inicio}.`
            : `A da ${atual.nome} encerrou. Fale com seu professor ou com a coordenação.`;
  const agir = !s.autorizado || (!feita && atual?.estado === "aberta");
  return (
    <>
      <AtualizarNaHora horas={s.periodos.flatMap((p) => [p.inicio, p.fim]).join(",")} />
      {texto && (
        <Link href="/aluno/presenca" className={`flex items-center gap-3.5 rounded-[18px] p-4 mb-5 ${agir ? "bg-yellow text-yellow-ink" : "bg-surface border border-border"}`}>
          <span className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 ${feita && !agir ? "bg-teal text-white" : "bg-ink text-paper"}`}>
            {feita && !agir ? <Check className="w-5 h-5" aria-hidden="true" /> : <Camera className="w-5 h-5" aria-hidden="true" />}
          </span>
          <span><span className="block font-extrabold">Presença com foto</span><span className="block text-sm font-semibold">{texto}</span></span>
        </Link>
      )}
      {s.autorizado && <AvisosDoCelular chave={chavesPush().publica} />}
    </>
  );
}
