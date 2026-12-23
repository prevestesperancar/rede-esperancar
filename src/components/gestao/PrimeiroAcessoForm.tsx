"use client";

import { useActionState, useEffect, useState } from "react";
import { conferirPastaPrimeiroAcesso, salvarPrimeiroAcesso } from "@/actions/gestao";
import { enderecoPastaDrive } from "@/lib/pasta-drive";
import { ERRO_PASTA, errosDosLinks, type LinksNucleo } from "@/lib/primeiro-acesso";

const CAMPOS: { nome: keyof LinksNucleo; rotulo: string; exemplo: string }[] = [
  { nome: "pastaDriveUrl", rotulo: "Link da pasta do Drive", exemplo: "https://drive.google.com/drive/folders/..." },
  { nome: "googleSheetsUrl", rotulo: "Planilha de inscritos (Google Sheets)", exemplo: "https://docs.google.com/spreadsheets/d/..." },
  { nome: "instagram", rotulo: "Instagram do núcleo", exemplo: "https://instagram.com/..." },
];

// Primeiro acesso da coordenação. Bloqueia a gestão até os três links estarem certos e a pasta, aberta.
export function PrimeiroAcessoForm({ nucleoNome, iniciais }: { nucleoNome: string; iniciais: LinksNucleo }) {
  const [erroServidor, acao, pendente] = useActionState(salvarPrimeiroAcesso, undefined);
  const [links, setLinks] = useState(iniciais);
  const [tocados, setTocados] = useState<Partial<Record<keyof LinksNucleo, boolean>>>({});
  const [conferencia, setConferencia] = useState<{ endereco: string; erro: string | null } | null>(null);
  const [tentativa, setTentativa] = useState(0);

  const erros = errosDosLinks(links);
  const endereco = enderecoPastaDrive(links.pastaDriveUrl);
  const resultado = conferencia && conferencia.endereco === endereco ? conferencia : null;
  const pastaAberta = resultado?.erro === null;

  // Confere a pasta logo depois que o link é colado, antes de salvar.
  useEffect(() => {
    if (!endereco) return;
    let atual = true;
    const espera = setTimeout(async () => {
      const erro = await conferirPastaPrimeiroAcesso(endereco).catch(() => ERRO_PASTA.indisponivel);
      if (atual) setConferencia({ endereco, erro });
    }, 500);
    return () => {
      atual = false;
      clearTimeout(espera);
    };
  }, [endereco, tentativa]);

  const liberado = Object.keys(erros).length === 0 && pastaAberta;

  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-[clamp(2rem,4.5vw,2.6rem)] leading-[0.98] tracking-tight mb-2">
        Boas-vindas ao portal de {nucleoNome}
      </h1>
      <p className="text-sm text-ink-soft mb-6">
        Para começar, informe os três links do núcleo. A gestão só é liberada quando todos estiverem certos.
      </p>

      <form action={acao} noValidate className="bg-surface border border-border rounded-[18px] p-6 flex flex-col gap-5">
        <div className="rounded-xl bg-yellow/15 border border-yellow/40 p-4 text-sm">
          <b>Pasta do Google Drive.</b> Crie uma pasta no seu Drive, clique em <b>Compartilhar</b> e, em{" "}
          <b>Acesso geral</b>, escolha <b>Qualquer pessoa com o link</b>, como <b>Leitor</b>. Só a
          coordenação deste núcleo verá o link aqui no sistema. Mesmo assim, não o divulgue e não guarde na pasta
          documentos ou dados pessoais de estudantes, porque quem tiver o link consegue abrir.
        </div>

        {CAMPOS.map(({ nome, rotulo, exemplo }) => {
          const ehPasta = nome === "pastaDriveUrl";
          const mostrar = tocados[nome] || links[nome] !== "";
          const erro = (mostrar && erros[nome]) || (ehPasta && resultado?.erro) || null;
          return (
            <div key={nome} className="flex flex-col gap-1.5">
              <label htmlFor={nome} className="text-xs font-bold uppercase tracking-wide text-ink-soft">
                {rotulo}
              </label>
              <input
                id={nome}
                name={nome}
                type="url"
                value={links[nome]}
                onChange={(e) => setLinks({ ...links, [nome]: e.target.value })}
                onBlur={() => setTocados((t) => ({ ...t, [nome]: true }))}
                placeholder={exemplo}
                aria-invalid={!!erro}
                aria-describedby={`${nome}-aviso`}
                className={`w-full rounded-xl border bg-paper px-4 py-2.5 text-sm outline-none focus:border-ink ${
                  erro ? "border-terracotta" : "border-border-strong"
                }`}
              />
              <div id={`${nome}-aviso`} aria-live="polite" className="text-sm">
                {erro ? (
                  <p className="font-semibold text-terracotta">
                    {erro}{" "}
                    {ehPasta && resultado?.erro && (
                      <button
                        type="button"
                        onClick={() => {
                          setConferencia(null);
                          setTentativa((n) => n + 1);
                        }}
                        className="underline"
                      >
                        Conferir de novo
                      </button>
                    )}
                  </p>
                ) : ehPasta && endereco ? (
                  <p className={pastaAberta ? "font-semibold text-teal" : "text-ink-soft"}>
                    {pastaAberta ? "Pasta aberta, tudo certo." : "Conferindo a pasta…"}
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}

        {erroServidor && <p role="alert" className="text-sm font-semibold text-terracotta">{erroServidor}</p>}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!liberado || pendente}
            className="px-6 py-2.5 rounded-full bg-ink text-paper text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {pendente ? "Salvando…" : "Salvar e continuar"}
          </button>
          {!liberado && <span className="text-sm text-ink-soft">Preencha os três links para continuar.</span>}
        </div>
      </form>
    </div>
  );
}
