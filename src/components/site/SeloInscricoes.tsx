import { Tag } from "@/components/ui/Tag";
import { temVaga, type Abertas } from "@/lib/inscricoes-abertas";

export function SeloInscricoes({ abertas }: { abertas: Abertas }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {temVaga(abertas) ? <Tag tone="open">Inscrições abertas</Tag> : <Tag tone="soon">Inscrições encerradas</Tag>}
      {abertas.voluntarios.length > 0 && <Tag tone="open">Seja voluntário(a)</Tag>}
    </span>
  );
}
