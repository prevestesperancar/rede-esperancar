"use client";

import { useState } from "react";
import { avisarAprovados } from "@/actions/inscricoes-formulario";
import { erroDoAviso, montarEmail, type Aviso, type Candidato, type Encontro } from "@/lib/inscricoes";

const CAMPO = "mt-1 block w-full rounded-lg border border-border-strong bg-surface px-3 py-2.5 text-sm font-normal outline-none focus:border-yellow";

function Encontros({ titulo, valor, mudar }: { titulo: string; valor: Encontro; mudar: (e: Encontro) => void }) {
  return (
    <fieldset className="border border-border rounded-xl p-4">
      <legend className="px-1 text-sm font-extrabold">{titulo}</legend>
      <div className="grid grid-cols-2 gap-3 text-xs font-bold">
        <label>Data<input type="date" value={valor.data} onChange={(e) => mudar({ ...valor, data: e.target.value })} className={CAMPO} /></label>
        <label>Horário<input type="time" value={valor.hora} onChange={(e) => mudar({ ...valor, hora: e.target.value })} className={CAMPO} /></label>
        <label className="col-span-2">Local<input value={valor.local} maxLength={500} placeholder="Nome do lugar, endereço e sala" onChange={(e) => mudar({ ...valor, local: e.target.value })} className={CAMPO} /></label>
      </div>
    </fieldset>
  );
}

export function Avisar({ formularioId, nucleo, estudantes, pessoas, inicial, fechar }: { estudantes: boolean; formularioId: string; nucleo: string; pessoas: Candidato[]; inicial: Aviso; fechar: () => void }) {
  const [a, setA] = useState(inicial);
  const [reenviar, setReenviar] = useState(false);
  const [enviando, setEnviando] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [fim, setFim] = useState<{ enviados: number; falhas: string[] } | null>(null);

  const aprovadas = pessoas.filter((p) => p.situacao === "APROVADA");
  const jaAvisadas = aprovadas.filter((p) => p.avisadaEm).length;
  const [fila, setFila] = useState<string[] | null>(null);
  const alvo = fila ?? aprovadas.filter((p) => reenviar || !p.avisadaEm).map((p) => p.id);
  const exemplo = aprovadas.find((p) => p.turma) ?? aprovadas[0];
  const semTurma = estudantes ? aprovadas.filter((p) => !p.turma).length : 0;
  const falta = erroDoAviso(a);

  const enviar = async () => {
    if (falta) return setErro(falta);
    if (!confirm(`Enviar o e-mail de aprovação para ${alvo.length === 1 ? "1 pessoa" : `${alvo.length} pessoas`}?`)) return;
    setErro(null);
    setFila(alvo);
    let enviados = 0;
    const falhas: string[] = [];
    try {
      for (let i = 0; i < alvo.length; i += 5) {
        setEnviando(i);
        const r = await avisarAprovados(formularioId, alvo.slice(i, i + 5), a, reenviar);
        if (r.erro) { setErro(r.erro); break; }
        enviados += r.enviados;
        falhas.push(...r.falhas);
        // Cinco falhas seguidas: o serviço de e-mail está recusando, não adianta insistir.
        if (r.enviados === 0 && r.falhas.length === 5) { setErro("O envio parou porque o serviço de e-mail está recusando. Tente mais tarde: quem já recebeu não recebe de novo."); break; }
      }
    } catch {
      setErro("A conexão caiu no meio do envio. Tente de novo: quem já recebeu não recebe de novo.");
    }
    setEnviando(null);
    setFila(null);
    setReenviar(false);
    setFim({ enviados, falhas });
  };

  return (
    <section aria-label="E-mail de aprovação" className="bg-surface border-2 border-yellow rounded-[18px] p-5 sm:p-6 mb-5">
      <div className="flex items-start justify-between gap-4 mb-4">
        <h2 className="font-extrabold text-lg">E-mail de aprovação</h2>
        <button type="button" onClick={fechar} disabled={enviando !== null} className="text-sm font-bold text-ink-soft hover:text-ink disabled:opacity-50">Fechar</button>
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-soft">Preencha a aula inaugural, a matrícula ou as duas.</p>
          <Encontros titulo="Aula inaugural" valor={a.aula} mudar={(aula) => setA({ ...a, aula })} />
          <Encontros titulo="Matrícula" valor={a.matricula} mudar={(matricula) => setA({ ...a, matricula })} />
          <label className="text-xs font-bold">Documentos para levar (um por linha)<textarea rows={4} maxLength={3000} value={a.documentos} onChange={(e) => setA({ ...a, documentos: e.target.value })} className={CAMPO} /></label>
          <label className="text-xs font-bold">Recado extra (opcional)<textarea rows={3} maxLength={3000} value={a.mensagem} onChange={(e) => setA({ ...a, mensagem: e.target.value })} className={CAMPO} /></label>
        </div>
        <div>
          <div className="text-xs font-bold text-ink-soft mb-2">Como o e-mail chega</div>
          {falta ? <p className="rounded-xl bg-paper p-4 text-sm text-ink-soft">{falta}</p> : <div className="rounded-xl bg-white p-4 border border-border overflow-hidden break-words" dangerouslySetInnerHTML={{ __html: montarEmail(a, { nome: exemplo?.nome ?? "Nome", nucleo, turma: exemplo?.turma }).html }} />}
        </div>
      </div>
      <div className="mt-5 pt-5 border-t border-border flex flex-col gap-3 text-sm">
        {pessoas.length > aprovadas.length && <p className="text-ink-soft">{pessoas.length - aprovadas.length === 1 ? "1 pessoa selecionada não está aprovada e não vai receber." : `${pessoas.length - aprovadas.length} pessoas selecionadas não estão aprovadas e não vão receber.`}</p>}
        {semTurma > 0 && <p className="font-semibold text-terracotta">{semTurma === 1 ? "1 pessoa aprovada ainda não tem turma: o e-mail dela" : `${semTurma} pessoas aprovadas ainda não têm turma: o e-mail delas`} vai sem a turma e sem o acesso ao portal. Para incluir, clique em Aprovar e escolha a turma antes de enviar.</p>}
        {jaAvisadas > 0 && <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={reenviar} disabled={enviando !== null} onChange={(e) => setReenviar(e.target.checked)} className="w-4 h-4 accent-[var(--teal)]" />Enviar de novo para {jaAvisadas === 1 ? "1 pessoa que já recebeu" : `${jaAvisadas} pessoas que já receberam`}</label>}
        {erro && <p role="alert" className="font-semibold text-terracotta">{erro}</p>}
        {fim && (
          <div role="status">
            <p className="font-bold">{fim.enviados === 1 ? "1 e-mail enviado." : `${fim.enviados} e-mails enviados.`}</p>
            {fim.falhas.length > 0 && <p className="text-terracotta mt-1">Não foi possível enviar para: {fim.falhas.join(", ")}.</p>}
          </div>
        )}
        <button type="button" onClick={enviar} disabled={enviando !== null || alvo.length === 0} className="self-start font-extrabold px-6 py-3 rounded-full bg-yellow text-yellow-ink disabled:opacity-50">
          {enviando !== null ? `Enviando ${Math.min(enviando + 5, alvo.length)} de ${alvo.length}…` : alvo.length === 0 ? "Ninguém para avisar" : `Enviar para ${alvo.length === 1 ? "1 pessoa" : `${alvo.length} pessoas`}`}
        </button>
      </div>
    </section>
  );
}
