"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CameraOff } from "lucide-react";
import { ligarPresencaFoto, marcarFaltasRestantes, marcarPresencaManual, marcarSemAula, type RespostaPresenca } from "@/actions/presenca";
import { CONTROLE_BOTAO, CONTROLE_SELECT } from "@/components/gestao/controles";
import { diaLegivel, type EstadoJanela } from "@/lib/presenca";
import { Janela } from "@/components/drive/Janela";

type Estudante = { id: string; nome: string; autorizou: boolean; presente: boolean | null; hora: string | null; sala: string | null; selfie: string | null };
type Dados = {
  coordenacao: boolean; pronta: boolean; falta: string | null; turmas: { id: string; nome: string; ligada: boolean }[]; turmaId: string | null;
  dia: string; hoje: string; semAula: boolean; periodos: { id: string; nome: string }[]; periodo: string; inicio: string | null; fim: string | null; estado: EstadoJanela; estudantes: Estudante[];
};
const foto = (id: string) => `/api/drive/arquivo/${id}`;

export function PainelPresenca(p: Dados) {
  const router = useRouter();
  const [indo, comecar] = useTransition();
  const [aviso, setAviso] = useState<RespostaPresenca | null>(null);
  const [vendo, setVendo] = useState<Estudante | null>(null);
  const turma = p.turmas.find((t) => t.id === p.turmaId);
  const rodar = (acao: () => Promise<RespostaPresenca>) =>
    comecar(async () => {
      const r = await acao().catch(() => ({ ok: false, mensagem: "Sem conexão. Tente de novo." }));
      setAviso(r);
      if (r.ok) router.refresh();
    });
  const ir = (turmaId: string, dia: string, periodo?: string) => { setAviso(null); router.push(`/gestao/presenca?turma=${turmaId}&dia=${dia}${periodo === undefined ? "" : `&periodo=${periodo}`}`); };
  const nomePeriodo = p.periodos.find((x) => x.id === p.periodo)?.nome;

  if (!turma) return <p className="text-sm text-ink-soft">Cadastre uma turma para usar a presença com foto.</p>;
  const comFoto = p.estudantes.filter((e) => e.hora).length;
  const semRegistro = p.estudantes.filter((e) => e.presente === null).length;
  const janela = p.semAula ? "Dia marcado como sem aula." : !p.inicio ? (p.periodos.length ? "Este período não está mais na grade." : "Não há aula na grade neste dia.") : `A presença da ${nomePeriodo} ${p.estado === "aberta" ? "está aberta" : p.estado === "encerrada" ? "ficou aberta" : "abre"} das ${p.inicio} às ${p.fim}.`;
  const passado = p.dia < p.hoje || (p.dia === p.hoje && p.estado === "encerrada");

  return (
    <div>
      {p.falta && <p className="rounded-[18px] bg-yellow/20 text-yellow-ink font-bold text-sm p-4 mb-4">{p.falta}</p>}
      <div className="flex flex-wrap items-center gap-2.5 mb-4">
        <select aria-label="Turma" value={turma.id} onChange={(e) => ir(e.target.value, p.dia)} className={CONTROLE_SELECT}>{p.turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}{t.ligada ? "" : " (desligada)"}</option>)}</select>
        <input type="date" aria-label="Dia" value={p.dia} onChange={(e) => e.target.value && ir(turma.id, e.target.value)} className={CONTROLE_SELECT.replace("controle-select", "").replace("pr-9", "")} />
        {p.coordenacao && (
          <button type="button" role="switch" aria-checked={turma.ligada} disabled={indo || (!turma.ligada && !p.pronta)} onClick={() => rodar(() => ligarPresencaFoto(turma.id, !turma.ligada))} className={`${CONTROLE_BOTAO} gap-2.5 disabled:opacity-50`}>
            <span aria-hidden="true" className={`w-9 h-5 rounded-full p-0.5 transition-colors ${turma.ligada ? "bg-teal" : "bg-border-strong"}`}><span className={`block w-4 h-4 rounded-full bg-white transition-transform ${turma.ligada ? "translate-x-4" : ""}`} /></span>
            {turma.ligada ? "Ligada nesta turma" : "Desligada nesta turma"}
          </button>
        )}
        {p.coordenacao && turma.ligada && p.dia >= p.hoje && (p.inicio || p.semAula) && (
          <button type="button" disabled={indo} onClick={() => rodar(() => marcarSemAula(turma.id, p.dia, !p.semAula))} className={CONTROLE_BOTAO}>{p.semAula ? "Voltar a ter aula neste dia" : "Não tem aula neste dia"}</button>
        )}
      </div>
      <div role="status">{aviso && <p className={`text-sm font-bold rounded-xl px-4 py-2.5 mb-4 ${aviso.ok ? "text-teal bg-teal/10" : "text-terracotta bg-terracotta/10"}`}>{aviso.mensagem}</p>}</div>

      {p.periodos.length > 1 && (
        <div role="group" aria-label="Período" className="flex flex-wrap gap-2 mb-4">
          {p.periodos.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === p.periodo} onClick={() => ir(turma.id, p.dia, x.id)} className={`rounded-full px-4 py-2 text-sm font-bold first-letter:uppercase ${x.id === p.periodo ? "bg-ink text-paper" : "bg-surface border border-border text-ink-soft"}`}>{x.nome}</button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 text-sm">
        <p><b>{diaLegivel(p.dia)}.</b> {turma.ligada ? janela : "A presença com foto está desligada nesta turma."} {comFoto} de {p.estudantes.length} com foto.{turma.ligada && " Quem registra com foto já fica presente, sem precisar confirmar."}</p>
        {p.coordenacao && turma.ligada && passado && p.inicio && !p.semAula && semRegistro > 0 && (
          <button type="button" disabled={indo} className={CONTROLE_BOTAO} onClick={() => confirm(`Marcar falta para ${semRegistro} ${semRegistro === 1 ? "estudante" : "estudantes"} sem registro na ${nomePeriodo} de ${diaLegivel(p.dia)}?`) && rodar(() => marcarFaltasRestantes(turma.id, p.dia, p.periodo))}>
            Marcar falta de quem não registrou ({semRegistro})
          </button>
        )}
      </div>

      {p.estudantes.length === 0 && <p className="text-sm text-ink-soft">Ninguém matriculado nesta turma ainda.</p>}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3.5">
        {p.estudantes.map((e) => (
          <li key={e.id} className="rounded-[18px] bg-surface border border-border overflow-hidden flex flex-col">
            {e.sala || e.selfie ? (
              <button type="button" onClick={() => setVendo(e)} aria-label={`Ver foto de ${e.nome}`} className="relative block aspect-[3/4] bg-paper">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {e.sala && <img src={foto(e.sala)} alt="" loading="lazy" className="w-full h-full object-cover" />}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {e.selfie && <img src={foto(e.selfie)} alt="" loading="lazy" className="absolute top-2.5 left-2.5 w-14 h-[74px] object-cover rounded-xl border-2 border-surface" />}
              </button>
            ) : (
              <div className="aspect-[3/4] bg-paper flex flex-col items-center justify-center gap-1.5 text-xs text-ink-soft"><CameraOff className="w-6 h-6" aria-hidden="true" />{e.hora ? "Foto apagada" : e.autorizou || !p.pronta ? "Sem foto" : "Ainda não autorizou fotos"}</div>
            )}
            <div className="p-3.5 flex-1 flex flex-col gap-2">
              <div className="font-bold text-sm break-words">{e.nome}</div>
              <div className={`text-xs font-bold ${e.presente ? "text-teal" : e.presente === false ? "text-terracotta" : "text-ink-soft"}`}>{e.presente ? `Presente${e.hora ? `, às ${e.hora}` : ""}` : e.presente === false ? "Falta" : "Sem registro"}</div>
              {p.coordenacao && p.dia <= p.hoje && (
                <div className="flex gap-3 mt-auto text-xs font-bold">
                  {e.presente !== true && <button type="button" disabled={indo} onClick={() => rodar(() => marcarPresencaManual(turma.id, e.id, p.dia, p.periodo, true))} className="text-teal">Marcar presença</button>}
                  {e.presente !== false && <button type="button" disabled={indo} onClick={() => rodar(() => marcarPresencaManual(turma.id, e.id, p.dia, p.periodo, false))} className="text-terracotta">{e.hora && e.presente ? "Corrigir para falta" : "Marcar falta"}</button>}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      {vendo && (
        <Janela titulo={vendo.nome} larga fechar={() => setVendo(null)}>
          <p className="text-sm text-ink-soft mb-3">{diaLegivel(p.dia)}, às {vendo.hora}</p>
          <div className="flex justify-center gap-3 mb-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {vendo.sala && <img src={foto(vendo.sala)} alt={`Foto da presença de ${vendo.nome}`} className="min-w-0 max-h-[60vh] rounded-xl" />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {vendo.selfie && <img src={foto(vendo.selfie)} alt="Selfie" className="min-w-0 max-h-[60vh] rounded-xl" />}
          </div>
          <button type="button" onClick={() => setVendo(null)} className="font-bold text-sm px-5 py-2.5 rounded-full border border-border-strong text-ink-soft">Fechar</button>
        </Janela>
      )}
    </div>
  );
}
