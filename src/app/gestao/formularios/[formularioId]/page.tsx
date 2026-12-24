import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { AbrirFechar } from "@/components/formularios/AbrirFechar";
import { Editor } from "@/components/formularios/Editor";
import { Respostas } from "@/components/formularios/Respostas";
import { CopiarLinkButton } from "@/components/gestao/CopiarLinkButton";
import { auth } from "@/lib/auth";
import { camposAtivos, lerCampos, lerCamposSemFormato } from "@/lib/formularios";
import { lerRespostas } from "@/lib/formularios-servidor";
import { getFormularioDetalhe } from "@/lib/queries/formularios";

const PERMITIDOS = ["COORDENACAO", "ADMIN"];

export default async function FormularioDetalhePage({ params, searchParams }: { params: Promise<{ formularioId: string }>; searchParams: Promise<{ aba?: string; ver?: string; n?: string; resposta?: string }> }) {
  const [{ formularioId }, q, session] = await Promise.all([params, searchParams, auth()]);
  if (!session?.user?.nucleoId) redirect("/login");
  if (!PERMITIDOS.includes(session.user.role)) redirect("/gestao");
  const f = await getFormularioDetalhe(formularioId, session.user.nucleoId);
  if (!f) notFound();

  const campos = lerCampos(f.campos);
  const host = (await headers()).get("host");
  const link = `${host?.startsWith("localhost") ? "http" : "https"}://${host}/formularios/${f.id}`;
  const respostas = q.aba === "respostas";
  const aba = (atual: boolean) => `px-4 py-3 text-sm font-bold border-b-[3px] ${atual ? "border-yellow text-ink" : "border-transparent text-ink-soft hover:text-ink"}`;

  return (
    <div>
      <Link href="/gestao/formularios" className="text-sm font-bold text-ink-soft hover:text-ink">← Formulários</Link>
      <div className="mt-3 mb-4 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl leading-tight break-words min-w-0">{f.titulo}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <AbrirFechar formularioId={f.id} ativo={f.ativo} />
          <a href={`/formularios/${f.id}?previa`} target="_blank" className="font-bold text-sm px-4 py-2 rounded-full border border-border-strong text-ink-soft hover:text-ink">Ver prévia</a>
          <CopiarLinkButton link={link} />
        </div>
      </div>
      <nav aria-label="Partes do formulário" className="flex justify-center border-b border-border mb-5">
        <Link href={`/gestao/formularios/${f.id}`} aria-current={respostas ? undefined : "page"} className={aba(!respostas)}>Perguntas</Link>
        <Link href={`/gestao/formularios/${f.id}?aba=respostas`} aria-current={respostas ? "page" : undefined} className={aba(respostas)}>Respostas ({f.respostas.length})</Link>
      </nav>
      {respostas ? (
        <Respostas formularioId={f.id} campos={lerCamposSemFormato(f.campos).filter((c) => c.tipo !== "secao")} respostas={f.respostas.map((r) => ({ id: r.id, quando: r.createdAt, dados: lerRespostas(r.respostas) }))} ver={q.resposta ? "pessoa" : q.ver} n={q.resposta ? f.respostas.findIndex((r) => r.id === q.resposta) + 1 : Number(q.n)} selecionar={!!f.inscricao} />
      ) : (
        <Editor formularioId={f.id} inicial={{ titulo: f.titulo, descricao: f.descricao ?? "", mensagemFinal: f.mensagemFinal ?? "", inscricao: f.inscricao, capaUrl: f.capaUrl, campos: camposAtivos(campos) }} />
      )}
    </div>
  );
}
