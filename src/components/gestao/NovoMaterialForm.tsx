"use client";

import { useActionState, useState } from "react";
import { criarMaterial } from "@/actions/gestao";
import { TurmasMaterialInput, type TurmaOpcao } from "@/components/gestao/TurmasMaterialInput";
import { CampoArquivo } from "@/components/common/CampoArquivo";
import { TAMANHO_MAXIMO_DOCUMENTO } from "@/lib/upload-limits";

const TIPO_LABEL: Record<string, string> = {
  SLIDE: "Slide",
  EXERCICIO: "Exercício",
  VIDEO: "Vídeo",
  OUTRO: "Outro",
};

export function NovoMaterialForm({ disciplinas, turmas }: { disciplinas: { id: string; nome: string }[]; turmas: TurmaOpcao[] }) {
  // Muda a cada material salvo, para a escolha de turmas voltar ao início.
  const [vez, setVez] = useState(0);
  const [error, action, pending] = useActionState(async (anterior: string | undefined, dados: FormData) => {
    const erro = await criarMaterial(anterior, dados);
    if (!erro) setVez((v) => v + 1);
    return erro;
  }, undefined);

  return (
    <form action={action} className="bg-surface border border-border rounded-[18px] p-5 mb-6 flex flex-col gap-3">
      <div className="font-extrabold text-[15px]">Novo material</div>
      <input
        name="titulo"
        placeholder="Título"
        required
        className="rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink"
      />
      <textarea
        name="descricao"
        placeholder="Descrição"
        rows={2}
        className="rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink resize-none"
      />
      <div className="grid sm:grid-cols-3 gap-3">
        <select
          name="disciplinaId"
          defaultValue=""
          className="rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink bg-surface"
        >
          <option value="">Sem disciplina</option>
          {disciplinas.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nome}
            </option>
          ))}
        </select>
        <input
          name="aula"
          placeholder="Aula (ex: Aula 3 — Funções)"
          className="rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink"
        />
        <select
          name="tipo"
          defaultValue="OUTRO"
          className="rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink bg-surface"
        >
          {Object.entries(TIPO_LABEL).map(([valor, label]) => (
            <option key={valor} value={valor}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-xs font-bold text-ink-faint uppercase tracking-wide mb-1">
          Arquivo (PDF, imagem...)
        </label>
        <CampoArquivo
          name="arquivo"
          tamanhoMaximo={TAMANHO_MAXIMO_DOCUMENTO}
          className="w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink file:mr-3 file:rounded-full file:border-0 file:bg-yellow file:text-yellow-ink file:font-bold file:text-xs file:px-3 file:py-1.5"
        />
      </div>
      <div>
        <label className="block text-xs font-bold text-ink-faint uppercase tracking-wide mb-1">
          Ou link de vídeo (YouTube, Drive...)
        </label>
        <input
          name="linkVideo"
          type="url"
          placeholder="https://youtube.com/..."
          className="w-full rounded-xl border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-ink"
        />
      </div>
      <TurmasMaterialInput key={vez} turmas={turmas} />
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" name="publico" className="w-4 h-4" />
        Tornar público (aparece no site para qualquer pessoa, em &ldquo;Materiais gratuitos&rdquo;)
      </label>
      {error && <p className="text-sm text-terracotta font-semibold">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="self-start font-extrabold text-sm px-5 py-2.5 rounded-full bg-yellow text-yellow-ink disabled:opacity-60"
      >
        {pending ? "Adicionando…" : "Adicionar material"}
      </button>
    </form>
  );
}
