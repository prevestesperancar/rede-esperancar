"use client";

import { useActionState, useState } from "react";
import { criarSenhaComCodigo, pedirCodigo, type EstadoCodigo } from "@/actions/codigo-acesso";

const CAMPO = "w-full rounded-xl border border-border-strong px-4 py-3 text-base outline-none focus:border-ink";
const BOTAO = "mt-1 font-extrabold text-sm px-6 py-3.5 rounded-full bg-yellow text-yellow-ink disabled:opacity-60";
const INICIAL: EstadoCodigo = { etapa: "email", email: "" };

export function CodigoAcessoForm() {
  const [pedido, pedir, pedindo] = useActionState(pedirCodigo, INICIAL);
  const [criacao, criar, criando] = useActionState(criarSenhaComCodigo, INICIAL);
  const [voltou, setVoltou] = useState(false);

  if (pedido.etapa === "email" || voltou) {
    return (
      <form action={pedir} onSubmit={() => setVoltou(false)} className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-xl mb-1">Criar minha senha</h1>
          <p className="text-sm text-ink-soft">Digite o e-mail que você usou na inscrição. Vamos enviar um código para ele.</p>
        </div>
        <label className="text-sm font-semibold">
          E-mail
          <input name="email" type="email" required autoComplete="email" defaultValue={pedido.email} className={`${CAMPO} mt-1.5 font-normal`} placeholder="seu@email.com" />
        </label>
        {pedido.erro && <p role="alert" className="text-sm text-terracotta font-semibold">{pedido.erro}</p>}
        <button type="submit" disabled={pedindo} className={BOTAO}>{pedindo ? "Enviando…" : "Receber código"}</button>
      </form>
    );
  }

  return (
    <div>
      <form action={criar} className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-xl mb-1">Confira seu e-mail</h1>
          <p className="text-sm text-ink-soft">
            Se <b className="[overflow-wrap:anywhere]">{pedido.email}</b> estiver cadastrado, o código chega em alguns minutos. Olhe também o spam.
          </p>
        </div>
        <input type="hidden" name="email" value={pedido.email} />
        <label className="text-sm font-semibold">
          Código de 6 números
          <input name="codigo" required inputMode="numeric" autoComplete="one-time-code" maxLength={7} className={`${CAMPO} mt-1.5 font-mono tracking-[0.3em]`} />
        </label>
        <label className="text-sm font-semibold">
          Nova senha
          <input name="senha" type="password" required minLength={8} autoComplete="new-password" className={`${CAMPO} mt-1.5 font-normal`} />
          <span className="block mt-1 text-xs font-normal text-ink-faint">Pelo menos 8 caracteres, com letra e número.</span>
        </label>
        <label className="text-sm font-semibold">
          Repita a senha
          <input name="confirmacao" type="password" required minLength={8} autoComplete="new-password" className={`${CAMPO} mt-1.5 font-normal`} />
        </label>
        {criacao.erro && <p role="alert" className="text-sm text-terracotta font-semibold">{criacao.erro}</p>}
        <button type="submit" disabled={criando} className={BOTAO}>{criando ? "Salvando…" : "Criar senha"}</button>
      </form>
      <button type="button" onClick={() => setVoltou(true)} className="mt-4 w-full text-center text-sm font-bold text-terracotta">
        Não recebi: pedir outro código
      </button>
      <p className="mt-1 text-center text-xs text-ink-faint">Espere 1 minuto entre um pedido e outro.</p>
    </div>
  );
}
