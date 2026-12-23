"use client";

import { useActionState } from "react";
import { salvarPrimeiroAcesso } from "@/actions/gestao";

const campo = "w-full rounded-xl border border-border-strong bg-paper px-4 py-2.5 text-sm outline-none focus:border-ink";

// Primeiro acesso da coordenação: pasta do Drive e links do núcleo. Bloqueia a gestão até salvar.
export function PrimeiroAcessoForm({ nucleoNome }: { nucleoNome: string }) {
  const [estado, acao, pendente] = useActionState(salvarPrimeiroAcesso, undefined);
  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-[clamp(2rem,4.5vw,2.6rem)] leading-[0.98] tracking-tight mb-2">
        Boas-vindas ao portal de {nucleoNome}
      </h1>
      <p className="text-sm text-ink-soft mb-6">
        Antes de começar, preencha os dados do núcleo. Eles ficam guardados para o sistema usar em fotos e relatórios.
        Se o núcleo já tem planilha ou Instagram cadastrados, pode deixar esses campos em branco.
      </p>

      <form action={acao} className="bg-surface border border-border rounded-[18px] p-6 flex flex-col gap-5">
        <div className="rounded-xl bg-yellow/15 border border-yellow/40 p-4 text-sm">
          <b>Pasta do Google Drive (obrigatória).</b> Crie uma pasta no seu Drive, clique em <b>Compartilhar</b> e,
          em <b>Acesso geral</b>, escolha <b>Qualquer pessoa com o link</b>, como <b>Leitor</b>. Depois cole o link abaixo.
          Ao salvar, o sistema confere se a pasta está aberta. Como qualquer pessoa com o link poderá ver o conteúdo,
          não guarde nela documentos ou dados pessoais de estudantes.
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Link da pasta do Drive</span>
          <input name="pastaDriveUrl" defaultValue={estado?.pastaDriveUrl} required placeholder="https://drive.google.com/drive/folders/..." className={campo} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Planilha de inscritos (Google Sheets)</span>
          <input name="googleSheetsUrl" defaultValue={estado?.googleSheetsUrl} placeholder="https://docs.google.com/spreadsheets/..." className={campo} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Instagram do núcleo</span>
          <input name="instagram" defaultValue={estado?.instagram} placeholder="https://instagram.com/..." className={campo} />
        </label>

        {estado && <p role="alert" className="text-sm font-semibold text-terracotta">{estado.erro}</p>}

        <button
          type="submit"
          disabled={pendente}
          className="self-start px-6 py-2.5 rounded-full bg-ink text-paper text-sm font-bold disabled:opacity-50"
        >
          {pendente ? "Conferindo a pasta…" : "Salvar e continuar"}
        </button>
      </form>
    </div>
  );
}
