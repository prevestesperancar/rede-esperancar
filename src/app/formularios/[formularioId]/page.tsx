import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { Responder } from "@/components/formularios/Responder";
import { camposAtivos, lerCampos } from "@/lib/formularios";
import { getFormularioPublico } from "@/lib/queries/formularios";

type Props = { params: Promise<{ formularioId: string }>; searchParams: Promise<{ previa?: string }> };

export const metadata: Metadata = { title: "Formulário | Rede Esperançar", robots: { index: false } };

export default async function FormularioPublicoPage({ params, searchParams }: Props) {
  const [{ formularioId }, q, session] = await Promise.all([params, searchParams, auth()]);
  const f = await getFormularioPublico(formularioId);
  if (!f) notFound();
  const u = session?.user;
  const previa = q.previa !== undefined && !!u && ["COORDENACAO", "ADMIN"].includes(u.role) && u.nucleoId === f.nucleoId;

  return (
    <div>
      <Header />
      <section className="max-w-[680px] mx-auto px-4 sm:px-6 pt-4 pb-14">
        {previa && <p className="mb-3 rounded-[14px] bg-ink text-paper text-sm font-semibold px-5 py-3">Prévia: só a coordenação vê esta página assim, e nada do que for preenchido é enviado.</p>}
        {f.ativo || previa ? (
          <Responder formularioId={f.id} titulo={f.titulo} capaUrl={f.capaUrl} descricao={f.descricao} campos={camposAtivos(lerCampos(f.campos))} previa={previa} />
        ) : (
          <div className="bg-surface border border-border rounded-[14px] overflow-hidden">
            <div aria-hidden="true" className="h-2.5 bg-yellow" />
            <div className="p-6">
              <h1 className="font-display text-2xl mb-2">Formulário fechado</h1>
              <p className="text-sm text-ink-soft">Este formulário não está recebendo respostas agora.</p>
            </div>
          </div>
        )}
      </section>
      <Footer />
    </div>
  );
}
