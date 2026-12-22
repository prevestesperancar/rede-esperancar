"use client";

import { useActionState } from "react";
import { salvarPrimeiroAcesso } from "@/actions/gestao";

const campo = "w-full rounded-xl border border-border-strong bg-paper px-4 py-2.5 text-sm outline-none focus:border-ink";

// Primeiro acesso da coordenação: pasta do Drive e links do núcleo. Bloqueia a gestão até salvar.
export function PrimeiroAcessoForm({ nucleoNome }: { nucleoNome: string }) {
  const [erro, acao, pendente] = useActionState(salvarPrimeiroAcesso, undefined);
  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-[clamp(2rem,4.5vw,2.6rem)] leading-[0.98] tracking-tight mb-2">
        Bem-vinda ao portal de {nucleoNome}
      </h1>
      <p className="text-sm text-ink-soft mb-6">
        Antes de começar, preencha os dados do núcleo. Eles ficam guardados para o sistema usar em fotos e relatórios.
      </p>

      <form action={acao} className="bg-surface border border-border rounded-[18px] p-6 flex flex-col gap-5">
        <div className="rounded-xl bg-yellow/15 border border-yellow/40 p-4 text-sm">
          <b>Pasta do Google Drive (obrigatória).</b> Crie uma pasta no seu Drive, abra o compartilhamento e
          adicione como <b>Editor</b> a conta do sistema. O e-mail dessa conta será informado aqui assim que estiver configurado.
          Depois cole o link da pasta abaixo.
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Link da pasta do Drive</span>
          <input name="pastaDriveUrl" required placeholder="https://drive.google.com/drive/folders/..." className={campo} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Planilha de inscritos (Google Sheets)</span>
          <input name="googleSheetsUrl" placeholder="https://docs.google.com/spreadsheets/..." className={campo} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Instagram do núcleo</span>
          <input name="instagram" placeholder="https://instagram.com/..." className={campo} />
        </label>


        {erro && <p className="text-sm font-semibold text-terracotta">{erro}</p>}

        <button
          type="submit"
          disabled={pendente}
          className="self-start px-6 py-2.5 rounded-full bg-ink text-paper text-sm font-bold disabled:opacity-50"
        >
          {pendente ? "Salvando…" : "Salvar e continuar"}
        </button>
      </form>
    </div>
  );
}
