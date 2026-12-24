import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { ImagemCapa } from "@/components/formularios/Capa";
import { TextoRico } from "@/components/formularios/TextoRico";
import { getFormularioPublico } from "@/lib/queries/formularios";

export default async function FormularioEnviadoPage({ params }: { params: Promise<{ formularioId: string }> }) {
  const f = await getFormularioPublico((await params).formularioId);
  if (!f) notFound();
  return (
    <div>
      <Header />
      <section className="max-w-[680px] mx-auto px-4 sm:px-6 pt-4 pb-14">
        {f.capaUrl && <div className="mb-3"><ImagemCapa url={f.capaUrl} /></div>}
        <div className="bg-surface border border-border rounded-[14px] overflow-hidden">
          <div aria-hidden="true" className="h-2.5 bg-yellow" />
          <div className="p-6">
            <h1 className="font-display text-2xl mb-3">{f.titulo}</h1>
            <p className="text-sm whitespace-pre-line mb-5"><TextoRico texto={f.mensagemFinal || "Sua resposta foi registrada. Obrigado por responder!"} /></p>
            <Link href="/" className="font-extrabold text-sm text-terracotta">Voltar para o site</Link>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
