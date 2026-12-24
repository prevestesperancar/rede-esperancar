"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, FileSpreadsheet, Plus, X } from "lucide-react";
import { CATEGORIAS, LIMITE_TEXTO, MAXIMO_POR_VEZ, chaveDoCampo, conferirCampo, conferirEmissao, cpfFormatado, dataPorExtenso, textoPadrao, trocarCampos, type Categoria, type PessoaCertificado } from "@/lib/certificados";
import { normalizarNome } from "@/lib/normalizar-nome";
import { BaixarLote } from "./BaixarLote";
import { CAMPO, CARTAO, PRIMARIO, ROTULO, SECUNDARIO, lerErro } from "./estilos";

export type Cadastrado = { id: string; nome: string; detalhe: string; turmas: string[]; ex?: boolean };
type Escolhida = PessoaCertificado & { chave: string };
const vazio = <T,>(v: () => T) => ({ ALUNO: v(), PROFESSOR: v(), VOLUNTARIO: v() }) as Record<Categoria, T>;

export function NovoCertificado({ nucleo, cidade, hoje, assinado, temPlanilha, turmas, cadastrados }: {
  nucleo: string; cidade: string; hoje: string; assinado: boolean; temPlanilha: boolean; turmas: { id: string; nome: string; arquivada: boolean }[]; cadastrados: Record<Categoria, Cadastrado[]>;
}) {
  const router = useRouter();
  const [categoria, setCategoria] = useState<Categoria>("ALUNO");
  const [listas, setListas] = useState(() => vazio<Escolhida[]>(() => []));
  const [textos, setTextos] = useState(() => vazio<string | null>(() => null));
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [horas, setHoras] = useState("");
  const [local, setLocal] = useState(cidade);
  const [data, setData] = useState(hoje);
  const [turma, setTurma] = useState("");
  const [comEx, setComEx] = useState(false);
  const [busca, setBusca] = useState("");
  const [campos, setCampos] = useState<string[]>([]);
  const [novoCampo, setNovoCampo] = useState<string | null>(null);
  const [erroCampo, setErroCampo] = useState<string | null>(null);
  const [porFora, setPorFora] = useState("");
  const [ocupado, setOcupado] = useState<"previa" | "gerar" | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<{ lote: string; total: number } | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  useEffect(() => () => { if (previa) URL.revokeObjectURL(previa); }, [previa]);

  const nomeDetalhe = CATEGORIAS[categoria].detalhe;
  const sugerido = trocarCampos(textoPadrao(categoria, nucleo, inicio, fim, !!horas), [], campos);
  const texto = textos[categoria] ?? sugerido;
  const comHoras = texto.includes("{horas}");
  const escolhidas = listas[categoria];
  const mudar = (f: (l: Escolhida[]) => Escolhida[]) => { setFeito(null); setErro(null); setListas((t) => ({ ...t, [categoria]: f(t[categoria]) })); };
  const editar = (chave: string, m: Partial<Escolhida>) => mudar((l) => l.map((p) => (p.chave === chave ? { ...p, ...m } : p)));

  const alvo = normalizarNome(busca);
  const arquivada = turmas.some((t) => t.id === turma && t.arquivada);
  const visiveis = cadastrados[categoria].filter((p) => (!p.ex || comEx || arquivada) && (categoria !== "ALUNO" || !turma || p.turmas.includes(turma)) && normalizarNome(p.nome).includes(alvo));
  const marcadas = new Set(escolhidas.map((p) => p.chave));
  const todas = visiveis.length > 0 && visiveis.every((p) => marcadas.has(p.id));
  const entrar = (ps: Cadastrado[]) => mudar((l) => [...l, ...ps.filter((p) => !l.some((x) => x.chave === p.id)).map((p) => ({ chave: p.id, pessoaId: p.id, nome: p.nome, detalhe: p.detalhe, horas: "", extras: {} }))]);
  const sair = (ids: Set<string>) => mudar((l) => l.filter((p) => !ids.has(p.chave)));

  // Traz do site o CPF, o RG e o que mais já existir. Só completa o que está vazio.
  const [versaoDados, setVersaoDados] = useState(0);
  const [naPlanilha, setNaPlanilha] = useState<null | "buscando" | { erro: string } | { total: number; semCpf: string[]; semRg: string[] }>(null);
  const pedidos = useRef(new Set<string>());
  useEffect(() => {
    const chaves = campos.map(chaveDoCampo);
    const novas = Object.values(listas).flat().filter((p) => p.pessoaId && chaves.some((c) => !p.extras[c] && !pedidos.current.has(`${p.pessoaId}|${c}`)));
    if (!novas.length) return;
    const ids = [...new Set(novas.map((p) => p.pessoaId!))];
    const marcas = ids.flatMap((id) => chaves.map((c) => `${id}|${c}`));
    marcas.forEach((m) => pedidos.current.add(m));
    fetch("/api/certificados/dados", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids, campos }) })
      .then(async (r) => {
        if (!r.ok) throw new Error("resposta");
        const achados = (await r.json()) as Record<string, Record<string, string>>;
        const completar = (p: Escolhida): Escolhida => {
          const a = p.pessoaId ? achados[p.pessoaId] : undefined;
          return a ? { ...p, extras: { ...p.extras, ...Object.fromEntries(Object.entries(a).filter(([c]) => !p.extras[c])) } } : p;
        };
        setListas((t) => ({ ALUNO: t.ALUNO.map(completar), PROFESSOR: t.PROFESSOR.map(completar), VOLUNTARIO: t.VOLUNTARIO.map(completar) }));
      })
      .catch(() => marcas.forEach((m) => pedidos.current.delete(m)));
  }, [campos, listas, versaoDados]);
  async function buscarNaPlanilha() {
    setNaPlanilha("buscando");
    try {
      const r = await fetch("/api/certificados/planilha", { method: "POST" });
      if (!r.ok) return setNaPlanilha({ erro: await lerErro(r) });
      setNaPlanilha((await r.json()) as { total: number; semCpf: string[]; semRg: string[] });
      pedidos.current.clear();
      setVersaoDados((n) => n + 1);
    } catch {
      setNaPlanilha({ erro: "Não deu certo: confira a internet e tente de novo." });
    }
  }
  const faltando = campos.map((c) => [c, escolhidas.filter((p) => !p.extras[chaveDoCampo(c)]?.trim()).length] as const).filter(([, n]) => n > 0);

  const incluir = () => {
    const linhas = porFora.split("\n").map((n) => n.split(/\t|;/).map((c) => c.trim().replace(/\s+/g, " "))).filter((c) => c[0]);
    if (!linhas.length) return;
    mudar((l) => {
      const nova = [...l];
      for (const [nome, ...resto] of linhas) {
        const detalhe = nomeDetalhe ? (resto.shift() ?? "") : "";
        const extras = Object.fromEntries(campos.flatMap((c, i) => (resto[i] ? [[chaveDoCampo(c), chaveDoCampo(c) === "cpf" ? cpfFormatado(resto[i]) : resto[i]]] : [])));
        // Quem já está na lista só recebe os dados; os outros entram.
        const mesmos = nova.flatMap((p, i) => (normalizarNome(p.nome) === normalizarNome(nome) ? [i] : []));
        const completa = !!detalhe || Object.keys(extras).length > 0;
        if (completa && mesmos.length === 1) nova[mesmos[0]] = { ...nova[mesmos[0]], detalhe: detalhe || nova[mesmos[0]].detalhe, extras: { ...nova[mesmos[0]].extras, ...extras } };
        else nova.push({ chave: crypto.randomUUID(), pessoaId: null, nome, detalhe, horas: "", extras });
      }
      return nova;
    });
    setPorFora("");
  };

  const definirCampos = (depois: string[]) => {
    setTextos((t) => {
      const n = { ...t };
      for (const c of Object.keys(n) as Categoria[]) if (n[c] !== null) n[c] = trocarCampos(n[c]!, campos, depois);
      return n;
    });
    setCampos(depois);
    setFeito(null);
  };
  const adicionarCampo = (rotulo: string) => {
    const e = conferirCampo(rotulo, campos);
    setErroCampo(e);
    if (e) return;
    definirCampos([...campos, rotulo.trim().replace(/\s+/g, " ")]);
    setNovoCampo(null);
  };

  async function enviar(para: "previa" | "gerar") {
    setErro(null);
    setFeito(null);
    if (porFora.trim()) return setErro("Há nomes digitados que ainda não entraram na lista. Clique em Adicionar à lista.");
    const extenso = dataPorExtenso(data);
    if (!local.trim() || !extenso) return setErro("Preencha a cidade e a data.");
    if (!!inicio !== !!fim) return setErro("Preencha o começo e o fim do período, ou deixe os dois em branco.");
    if (inicio && fim < inicio) return setErro("O fim do período está antes do começo.");
    const corpo = {
      categoria, texto, campos, localData: `${local.trim()}, ${extenso}`,
      pessoas: escolhidas.map((p) => ({ nome: p.nome, detalhe: p.detalhe, pessoaId: p.pessoaId, horas: p.horas || horas, extras: p.extras })),
    };
    const r = conferirEmissao(corpo);
    if ("erro" in r) return setErro(r.erro);
    setOcupado(para);
    try {
      const resp = await fetch(para === "previa" ? "/api/certificados/previa" : "/api/certificados", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) });
      if (!resp.ok) return setErro(await lerErro(resp));
      if (para === "previa") return setPrevia(URL.createObjectURL(await resp.blob()));
      setFeito({ lote: ((await resp.json()) as { lote: string }).lote, total: corpo.pessoas.length });
      setListas((t) => ({ ...t, [categoria]: [] }));
      setPrevia(null);
      router.refresh();
    } catch {
      setErro("Não deu certo: confira a internet e tente de novo.");
    } finally {
      setOcupado(null);
    }
  }

  return (
    <section className={`${CARTAO} flex flex-col gap-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold">Novo certificado</h2>
        <div role="group" aria-label="Para quem" className="flex flex-wrap gap-2">
          {(Object.keys(CATEGORIAS) as Categoria[]).map((c) => (
            <button key={c} type="button" aria-pressed={categoria === c} onClick={() => { setCategoria(c); setBusca(""); setErro(null); setPrevia(null); }} className={`rounded-full px-4 py-2 text-sm font-bold ${categoria === c ? "bg-ink text-paper" : "border border-border-strong hover:border-ink"}`}>{CATEGORIAS[c].rotulo}</button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="flex flex-col gap-3 min-w-0">
          <h3 className="font-extrabold">Pessoas cadastradas</h3>
          <div className="flex flex-wrap gap-2">
            {categoria === "ALUNO" && (
              <select value={turma} onChange={(e) => setTurma(e.target.value)} aria-label="Turma" className={`${CAMPO} controle-select pr-9 sm:w-auto sm:max-w-[220px]`}>
                <option value="">Todas as turmas</option>
                {turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}{t.arquivada ? " (arquivada)" : ""}</option>)}
              </select>
            )}
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo nome" aria-label="Buscar pessoa pelo nome" className={`${CAMPO} flex-1 min-w-[160px] sm:w-auto`} />
          </div>
          <div className="rounded-xl border border-border max-h-72 overflow-y-auto">
            {visiveis.length > 0 && (
              <label className="flex items-center gap-3 px-3 py-2.5 text-sm font-extrabold border-b border-border sticky top-0 bg-surface cursor-pointer">
                <input type="checkbox" checked={todas} onChange={() => (todas ? sair(new Set(visiveis.map((p) => p.id))) : entrar(visiveis))} className="w-4 h-4 accent-teal" />
                Selecionar {visiveis.length === 1 ? "a pessoa abaixo" : `as ${visiveis.length} pessoas`}
              </label>
            )}
            {visiveis.map((p) => (
              <label key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-paper">
                <input type="checkbox" checked={marcadas.has(p.id)} onChange={() => (marcadas.has(p.id) ? sair(new Set([p.id])) : entrar([p]))} className="w-4 h-4 accent-teal" />
                <span>{p.nome}{p.ex && <span className="text-ink-soft"> · ex-aluno</span>}{p.detalhe && <span className="text-ink-soft"> · {p.detalhe}</span>}</span>
              </label>
            ))}
            {!visiveis.length && <p className="p-3 text-sm text-ink-soft">Ninguém cadastrado aqui.</p>}
          </div>
          {categoria === "ALUNO" && !arquivada && cadastrados.ALUNO.some((p) => p.ex) && (
            <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={comEx} onChange={() => setComEx(!comEx)} className="w-4 h-4 accent-teal" />Mostrar ex-alunos</label>
          )}
        </div>
        <div className="flex flex-col gap-3 min-w-0">
          <h3 className="font-extrabold">Pessoas de fora do cadastro</h3>
          <label className="flex flex-col gap-1.5 text-sm text-ink-soft">
            <span>Um nome por linha. Pode colar uma lista{nomeDetalhe || campos.length ? <> ou, de uma planilha, as colunas nesta ordem: <b className="text-ink">{["Nome", ...(nomeDetalhe ? [nomeDetalhe] : []), ...campos].join("; ")}</b></> : ""}.{campos.length > 0 && " Quem já está na lista abaixo só recebe os dados."}</span>
            <textarea value={porFora} onChange={(e) => setPorFora(e.target.value)} rows={6} className={`${CAMPO} text-ink`} />
          </label>
          <button type="button" className={`${SECUNDARIO} self-start`} disabled={!porFora.trim()} onClick={incluir}><Plus className="w-4 h-4" aria-hidden="true" />Adicionar à lista</button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <label className={ROTULO}>Começo do período<input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className={CAMPO} /></label>
        <label className={ROTULO}>Fim do período<input type="date" value={fim} onChange={(e) => setFim(e.target.value)} className={CAMPO} /></label>
        <label className={ROTULO}>Carga horária<input inputMode="decimal" maxLength={6} value={horas} placeholder="Horas (opcional)" onChange={(e) => setHoras(e.target.value.replace(/[^\d.,]/g, ""))} className={CAMPO} /></label>
        <label className={ROTULO}>Cidade<input value={local} maxLength={80} onChange={(e) => setLocal(e.target.value)} className={CAMPO} /></label>
        <label className={ROTULO}>Data do certificado<input type="date" value={data} onChange={(e) => setData(e.target.value)} className={CAMPO} /></label>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="font-extrabold">Dados a mais no certificado</h3>
        <div className="flex flex-wrap items-center gap-2">
          {["CPF", "RG", ...campos.filter((c) => c !== "CPF" && c !== "RG")].map((c) => {
            const ligado = campos.includes(c);
            return (
              <button key={c} type="button" aria-pressed={ligado} onClick={() => (ligado ? definirCampos(campos.filter((x) => x !== c)) : adicionarCampo(c))} className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold ${ligado ? "bg-ink text-paper" : "border border-border-strong hover:border-ink"}`}>
                {c}{ligado ? <X className="w-3.5 h-3.5" aria-hidden="true" /> : <Plus className="w-3.5 h-3.5" aria-hidden="true" />}
              </button>
            );
          })}
          {novoCampo === null ? (
            <button type="button" onClick={() => setNovoCampo("")} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold underline">Outro dado</button>
          ) : (
            <span className="flex flex-wrap items-center gap-2">
              <input autoFocus value={novoCampo} maxLength={30} placeholder="Ex.: Matrícula" aria-label="Nome do dado" onChange={(e) => setNovoCampo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); adicionarCampo(novoCampo); } }} className={`${CAMPO} !w-48`} />
              <button type="button" className={SECUNDARIO} disabled={!novoCampo.trim()} onClick={() => adicionarCampo(novoCampo)}>Adicionar</button>
              <button type="button" className="text-sm font-bold" onClick={() => { setNovoCampo(null); setErroCampo(null); }}>Cancelar</button>
            </span>
          )}
        </div>
        {erroCampo && <p role="alert" className="text-sm font-semibold text-terracotta">{erroCampo}</p>}
        <p className="text-sm text-ink-soft">{campos.length ? "O que o site já tem aparece preenchido na lista “Vão receber”; complete o que faltar. Esses dados ficam protegidos e só aparecem no PDF." : "Escolha o que mais deve aparecer depois do nome."}</p>
        {temPlanilha && categoria === "ALUNO" && (
          <div className="flex flex-col items-start gap-2">
            <button type="button" className={SECUNDARIO} disabled={naPlanilha === "buscando"} onClick={buscarNaPlanilha}><FileSpreadsheet className="w-4 h-4" aria-hidden="true" />{naPlanilha === "buscando" ? "Buscando…" : "Buscar CPF e RG na planilha de inscrição"}</button>
            {naPlanilha && naPlanilha !== "buscando" && ("erro" in naPlanilha ? (
              <p role="alert" className="text-sm font-semibold text-terracotta">{naPlanilha.erro}</p>
            ) : (
              <div role="status" className="text-sm">
                <p className="font-bold">Pronto: CPF de {naPlanilha.total - naPlanilha.semCpf.length} e RG de {naPlanilha.total - naPlanilha.semRg.length} dos {naPlanilha.total} alunos ativos.</p>
                {naPlanilha.semCpf.length > 0 && <p className="text-ink-soft">Sem CPF válido: {naPlanilha.semCpf.join(", ")}.</p>}
                {naPlanilha.semRg.length > 0 && <p className="text-ink-soft">Sem RG: {naPlanilha.semRg.join(", ")}.</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label className={ROTULO}>Texto do certificado
          <textarea value={texto} maxLength={LIMITE_TEXTO} rows={4} onChange={(e) => setTextos((t) => ({ ...t, [categoria]: e.target.value }))} className={`${CAMPO} font-normal leading-relaxed`} />
        </label>
        <p className="text-sm text-ink-soft">
          Pode mudar à vontade. {"{nome}"}{nomeDetalhe ? `, {${nomeDetalhe.toLowerCase()}}` : ""}{campos.map((c) => `, {${chaveDoCampo(c)}}`).join("")} e {"{horas}"} são trocados pelos dados de cada pessoa.
          {textos[categoria] !== null && textos[categoria] !== sugerido && <> <button type="button" className="font-bold underline text-ink" onClick={() => setTextos((t) => ({ ...t, [categoria]: null }))}>Voltar ao texto sugerido</button></>}
        </p>
        {textos[categoria] !== null && textos[categoria] !== sugerido && (inicio || horas) && <p className="text-sm text-ink-soft">Como você mudou o texto, o período e a carga horária não entram sozinhos: escreva no texto.</p>}
      </div>

      {escolhidas.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-extrabold">Vão receber ({escolhidas.length})</h3>
          {faltando.length > 0 && <p className="text-sm font-semibold text-terracotta">Falta preencher: {faltando.map(([c, n]) => `${c} de ${n} ${n === 1 ? "pessoa" : "pessoas"}`).join(", ")}.</p>}
          <ul className="flex flex-col gap-2 max-h-80 overflow-y-auto pr-1">
            {escolhidas.map((p) => (
              <li key={p.chave} className={`flex flex-wrap items-center gap-2 ${campos.length ? "border-b border-border pb-2" : "sm:flex-nowrap"}`}>
                <input value={p.nome} maxLength={120} aria-label="Nome no certificado" onChange={(e) => editar(p.chave, { nome: e.target.value })} className={`${CAMPO} sm:w-auto sm:flex-1 sm:min-w-[220px]`} />
                {nomeDetalhe && <input value={p.detalhe} maxLength={80} placeholder={nomeDetalhe} aria-label={`${nomeDetalhe} de ${p.nome}`} onChange={(e) => editar(p.chave, { detalhe: e.target.value })} className={`${CAMPO} flex-1 sm:w-auto sm:max-w-[220px]`} />}
                {campos.map((c) => {
                  const k = chaveDoCampo(c), cpf = k === "cpf";
                  return <input key={k} value={p.extras[k] ?? ""} maxLength={80} inputMode={cpf ? "numeric" : undefined} autoComplete="off" placeholder={c} aria-label={`${c} de ${p.nome}`} onChange={(e) => editar(p.chave, { extras: { ...p.extras, [k]: cpf ? cpfFormatado(e.target.value) : e.target.value } })} className={`${CAMPO} !w-40`} />;
                })}
                {comHoras && <input value={p.horas} maxLength={6} inputMode="decimal" placeholder={horas ? `${horas} h` : "Horas"} aria-label={`Horas de ${p.nome}`} onChange={(e) => editar(p.chave, { horas: e.target.value.replace(/[^\d.,]/g, "") })} className={`${CAMPO} !w-24`} />}
                <button type="button" aria-label={`Tirar ${p.nome}`} onClick={() => sair(new Set([p.chave]))} className="p-2 rounded-full hover:bg-paper"><X className="w-4 h-4" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {previa && <iframe src={`${previa}#toolbar=0&navpanes=0&view=Fit`} title="Prévia do certificado" className="w-full aspect-[1.414/1] rounded-xl border border-border" />}
      {erro && <p role="alert" className="text-sm font-semibold text-terracotta">{erro}</p>}
      {feito && (
        <div role="status" className="flex flex-wrap items-center gap-3 text-sm font-bold">
          {feito.total === 1 ? "Certificado gerado." : `${feito.total} certificados gerados.`}
          <BaixarLote lote={feito.lote} total={feito.total} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={SECUNDARIO} disabled={!!ocupado || !escolhidas.length} onClick={() => enviar("previa")}><Eye className="w-4 h-4" aria-hidden="true" />{ocupado === "previa" ? "Montando…" : "Ver prévia"}</button>
        <button type="button" className={PRIMARIO} disabled={!!ocupado || !escolhidas.length || escolhidas.length > MAXIMO_POR_VEZ} onClick={() => enviar("gerar")}>{ocupado === "gerar" ? "Gerando…" : escolhidas.length > 1 ? `Gerar ${escolhidas.length} certificados` : "Gerar certificado"}</button>
        {escolhidas.length > MAXIMO_POR_VEZ && <span className="text-sm text-terracotta font-semibold">Até {MAXIMO_POR_VEZ} por vez.</span>}
        {!assinado && <span className="text-sm text-ink-soft">Ainda sem a assinatura da coordenação.</span>}
      </div>
    </section>
  );
}
