import { TriangleAlert } from "lucide-react";
import { COTAS_UERJ, RENDA_MAXIMA_COTA, prazoLegivel, type Direito, type Prazo } from "@/lib/vestibular";

export function AvisoCota({ direito, prazo }: { direito: Direito; prazo?: Prazo }) {
  const provavel = direito.situacao === "PROVAVEL";
  return (
    <div className={`rounded-2xl border-2 p-4 text-sm ${provavel ? "border-terracotta bg-terracotta/5" : "border-border-strong bg-surface"}`}>
      <p className={`flex items-start gap-2 font-extrabold text-base mb-1.5 ${provavel ? "text-terracotta" : ""}`}>
        <TriangleAlert className="w-5 h-5 flex-shrink-0 mt-0.5" aria-hidden="true" />
        {provavel ? "Você pode ter direito à cota da UERJ!" : "Confira se você tem direito à cota da UERJ"}
      </p>
      {provavel ? (
        <>
          <p>Pelo que você informou na inscrição do pré, estas opções podem servir para você:</p>
          <ul className="list-disc pl-5 my-1.5 font-bold">{direito.grupos.map((g) => <li key={g}>{COTAS_UERJ[g]}</li>)}</ul>
        </>
      ) : (
        <p>{direito.falta.length > 0 ? `No seu cadastro falta confirmar: ${direito.falta.join(", ")}. ` : ""}Têm cota: {COTAS_UERJ.NEGROS.toLowerCase()}; quem fez {COTAS_UERJ.PUBLICA.toLowerCase()}; {COTAS_UERJ.PCD}.</p>
      )}
      <p className="mt-1.5">Em todas, a renda bruta precisa ser de até {RENDA_MAXIMA_COTA} por pessoa da família (regra do Vestibular 2027). Só vale uma opção, e quem decide é a UERJ, pelos documentos.</p>
      {prazo && <p className="font-extrabold mt-1.5">Prazo dos documentos: {prazoLegivel(prazo)}.</p>}
      {/* Página inteira: abre em outra aba para não perder as respostas. */}
      <a href="/cotas-e-permanencia" target="_blank" rel="noopener noreferrer" className="inline-block mt-2 font-bold underline">Ver regras e documentos</a>
    </div>
  );
}
