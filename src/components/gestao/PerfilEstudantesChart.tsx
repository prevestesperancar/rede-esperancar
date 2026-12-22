import { GraficoBarras } from "@/components/gestao/GraficoBarras";

export function PerfilEstudantesChart({
  total,
  genero,
  racaCor,
  rendaFamiliar,
  cursoDesejado,
  bairroMunicipio,
  idadeMedia,
  presencaMediaMes,
}: {
  total: number;
  genero: { label: string; total: number }[];
  racaCor: { label: string; total: number }[];
  rendaFamiliar: { label: string; total: number }[];
  cursoDesejado: { label: string; total: number }[];
  bairroMunicipio: { label: string; total: number }[];
  idadeMedia: number | null;
  presencaMediaMes: number | null;
}) {
  return (
    <div className="bg-surface border border-border rounded-[18px] p-5 mb-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-extrabold text-[15px]">Perfil dos estudantes ativos</h3>
        <span className="text-[11px] font-bold uppercase text-teal bg-teal/10 px-2.5 py-1 rounded-full">
          {total} ativo(s)
        </span>
      </div>
      {total === 0 ? (
        <p className="text-sm text-ink-faint">Nenhum estudante ativo ainda.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mb-5">
            <div className="bg-paper rounded-2xl p-3.5">
              <div className="font-mono font-bold text-xl">
                {idadeMedia !== null ? `${idadeMedia}` : "—"}
              </div>
              <div className="text-[11px] font-semibold text-ink-soft mt-0.5">Idade média</div>
            </div>
            <div className="bg-paper rounded-2xl p-3.5">
              <div className="font-mono font-bold text-xl">
                {presencaMediaMes !== null ? `${presencaMediaMes}%` : "—"}
              </div>
              <div className="text-[11px] font-semibold text-ink-soft mt-0.5">
                Presença média no mês
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-6 mb-6">
            <div>
              <div className="text-[11px] font-extrabold text-ink-soft uppercase tracking-wider mb-3">
                Gênero
              </div>
              <GraficoBarras dados={genero} tipo="rosca" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold text-ink-soft uppercase tracking-wider mb-3">
                Raça/cor
              </div>
              <GraficoBarras dados={racaCor} tipo="rosca" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold text-ink-soft uppercase tracking-wider mb-3">
                Renda familiar
              </div>
              <GraficoBarras dados={rendaFamiliar} tipo="colunas" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 pt-6 border-t border-border">
            <div>
              <div className="text-[11px] font-extrabold text-ink-soft uppercase tracking-wider mb-3">
                Curso desejado
              </div>
              <GraficoBarras dados={cursoDesejado} />
            </div>
            <div>
              <div className="text-[11px] font-extrabold text-ink-soft uppercase tracking-wider mb-3">
                Bairro/município
              </div>
              <GraficoBarras dados={bairroMunicipio} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
