"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { AvisoCota } from "@/components/vestibular/AvisoCota";
import {
  BONUS, CAMPOS_NOTA, CONCEITOS, COTAS_UERJ, EXAMES, ISENCOES, fimDo, inscricaoAberta, prazoLegivel, type Direito, type Etapa, type Exame, type Resposta,
} from "@/lib/vestibular";

function Opcoes({ titulo, opcoes, valor, mudar }: { titulo: string; opcoes: Record<string, string>; valor: string; mudar: (v: string) => void }) {
  const nome = useId();
  return (
    <fieldset>
      <legend className="font-extrabold text-base mb-2">{titulo}</legend>
      <div className="flex flex-col gap-2">
        {Object.entries(opcoes).map(([id, rotulo]) => (
          <label key={id} className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-sm font-bold cursor-pointer focus-within:ring-2 focus-within:ring-ink ${valor === id ? "border-ink bg-yellow/20" : "border-border bg-surface"}`}>
            <input type="radio" name={nome} checked={valor === id} onChange={() => mudar(id)} className="w-4 h-4 accent-[#14161f] flex-shrink-0" />
            {rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const simNao = (v: boolean | null | undefined) => (v === true ? "SIM" : v === false ? "NAO" : "");

export function Pergunta({ exame, etapa, resposta, direito, hoje, aoSalvar }: {
  exame: Exame; etapa: Etapa; resposta?: Resposta; direito: Direito; hoje: string; aoSalvar?: () => void;
}) {
  const router = useRouter();
  const [inscrito, setInscrito] = useState(simNao(resposta?.inscrito));
  const [isencao, setIsencao] = useState(resposta?.isencao ?? "");
  const [cota, setCota] = useState(resposta?.cota ?? "");
  const [fez, setFez] = useState(simNao(resposta?.fez));
  const [conceito, setConceito] = useState(resposta?.conceito ?? "");
  const [notas, setNotas] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(resposta?.notas ?? {}).map(([k, v]) => [k, String(v).replace(".", ",")])));
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const curto = EXAMES[exame.tipo].curto, campos = CAMPOS_NOTA[exame.tipo], aberta = inscricaoAberta(exame, hoje);

  async function salvar(ainda = false) {
    setErro("");
    setSalvando(true);
    try {
      const r = await fetch("/api/aluno/vestibular", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ exameId: exame.id, etapa, inscrito, isencao, cota, fez, conceito, notas, ainda }),
      });
      if (!r.ok) {
        setErro(((await r.json().catch(() => null)) as { erro?: string } | null)?.erro ?? "Não foi possível salvar agora. Tente de novo.");
        return setSalvando(false);
      }
      router.refresh();
      if (aoSalvar) {
        aoSalvar();
        setSalvando(false);
      }
    } catch {
      setErro("Não deu certo: confira a internet e tente de novo.");
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void salvar(); }} className="flex flex-col gap-5">
      {etapa === "INSCRICAO" && (
        <>
          <Opcoes
            titulo={`Você se inscreveu ${EXAMES[exame.tipo].em} ${curto} ${exame.ano}?`} valor={inscrito} mudar={setInscrito}
            opcoes={{ SIM: "Sim, já me inscrevi", ...(aberta ? { AINDA: "Ainda não, mas vou me inscrever" } : {}), NAO: aberta ? "Não vou fazer esta prova" : "Não me inscrevi" }}
          />
          {aberta && inscrito === "AINDA" && <p className="text-sm font-bold">Inscrição: {prazoLegivel(exame.datas.inscricao!)}. Vamos perguntar de novo antes do fim do prazo.</p>}
          {inscrito === "SIM" && <Opcoes titulo="Teve isenção da taxa?" valor={isencao} mudar={setIsencao} opcoes={ISENCOES} />}
          {exame.tipo === "DISCURSIVA" && (inscrito === "SIM" || inscrito === "AINDA") && direito.situacao !== "SEM_INDICIO" && (cota === "" || cota === "NAO") && (!exame.datas.cotas || hoje <= fimDo(exame.datas.cotas)) && (
            <AvisoCota direito={direito} prazo={exame.datas.cotas} />
          )}
          {exame.tipo === "DISCURSIVA" && inscrito === "SIM" && <Opcoes titulo="Você se inscreveu em alguma cota?" valor={cota} mudar={setCota} opcoes={COTAS_UERJ} />}
        </>
      )}
      {etapa === "PROVA" && <Opcoes titulo={`Você fez a prova (${curto} ${exame.ano})?`} valor={fez} mudar={setFez} opcoes={{ SIM: "Sim, fiz a prova", NAO: "Não fiz a prova" }} />}
      {etapa === "RESULTADO" && !campos && (
        <Opcoes titulo={`Qual foi o seu conceito ${EXAMES[exame.tipo].em} ${curto} ${exame.ano}?`} valor={conceito} mudar={setConceito}
          opcoes={Object.fromEntries(CONCEITOS.map((c) => [c, BONUS[c] ? `${c} (passou, com ${BONUS[c]} pontos de bônus)` : `${c} (não passou)`]))} />
      )}
      {etapa === "RESULTADO" && campos && (
        <fieldset>
          <legend className="font-extrabold text-base mb-2">Quais foram as suas notas {EXAMES[exame.tipo].em} {curto} {exame.ano}?</legend>
          <div className="flex flex-col gap-3">
            {campos.map((c) => (
              <label key={c.id} className="flex items-center justify-between gap-3 text-sm font-bold">
                <span>{c.rotulo} <span className="font-normal text-ink-soft">(0 a {c.maximo})</span></span>
                <input inputMode="decimal" value={notas[c.id] ?? ""} onChange={(e) => setNotas((n) => ({ ...n, [c.id]: e.target.value }))} className="w-24 rounded-xl border border-border-strong bg-surface px-3 py-2.5 text-base text-right outline-none focus:border-ink" />
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {erro && <p role="alert" className="text-sm font-bold text-terracotta">{erro}</p>}
      <button type="submit" disabled={salvando} className="rounded-full bg-yellow text-yellow-ink font-extrabold text-base py-3.5 disabled:opacity-60">{salvando ? "Salvando…" : "Salvar resposta"}</button>
      {etapa === "RESULTADO" && !aoSalvar && <button type="button" disabled={salvando} onClick={() => salvar(true)} className="text-sm font-bold underline py-1">Ainda não vi meu resultado</button>}
    </form>
  );
}
