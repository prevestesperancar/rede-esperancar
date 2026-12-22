import { getConteudoSite } from "@/lib/queries/admin";
import { ConteudoSiteForm } from "@/components/admin/ConteudoSiteForm";
import { FotosSiteForm } from "@/components/admin/FotosSiteForm";
import { getFotosSite } from "@/lib/queries/site";
import { getTodasProvas } from "@/lib/queries/gestao";
import { NovaProvaForm } from "@/components/gestao/NovaProvaForm";
import { ApagarItemButton } from "@/components/gestao/ApagarItemButton";
import { apagarProva } from "@/actions/gestao";
import { SECOES_FOTO, type SecaoFoto } from "@/lib/fotos-site";

export default async function AdminConteudoPage() {
  const conteudo = await getConteudoSite();
  const provas = await getTodasProvas();
  const listas = await Promise.all(SECOES_FOTO.map((s) => getFotosSite(s.valor)));
  const fotosPorSecao = Object.fromEntries(SECOES_FOTO.map((s, i) => [s.valor, listas[i]])) as unknown as Record<SecaoFoto, { id: string; url: string; legenda: string | null }[]>;

  return (
    <div>
      <h1 className="font-display text-2xl mb-1">Conteúdo do site</h1>
      <p className="text-sm text-ink-soft mb-7">
        Edite o texto público de &ldquo;Quem somos nós&rdquo;, &ldquo;Monitoria&rdquo;, &ldquo;Cotas e permanência&rdquo; e os dados de contato geral da rede.
      </p>
      <ConteudoSiteForm
        quemSomosTexto={conteudo?.quemSomosTexto ?? null}
        contatoEmail={conteudo?.contatoEmail ?? null}
        contatoTelefone={conteudo?.contatoTelefone ?? null}
        contatoEndereco={conteudo?.contatoEndereco ?? null}
        monitoriaTexto={conteudo?.monitoriaTexto ?? null}
        cotasTexto={conteudo?.cotasTexto ?? null}
      />
      <FotosSiteForm fotosPorSecao={fotosPorSecao} />

      <div className="bg-surface border border-border rounded-[18px] p-5 mt-6">
        <h3 className="font-extrabold text-[15px] mb-1">Provas (contagem regressiva do aluno)</h3>
        <p className="text-xs text-ink-soft mb-3">
          Cadastradas aqui, as provas aparecem para todos os núcleos. Só o admin geral gerencia esta lista.
        </p>
        {provas.map((p) => (
          <div key={p.id} className="flex items-center justify-between py-2 border-b border-border last:border-b-0">
            <span className="text-sm">
              <b>{p.nome}</b>{" "}
              <span className="text-ink-faint font-mono text-xs">{p.data.toLocaleDateString("pt-BR")}</span>
              {p.nucleo && <span className="text-ink-faint text-xs"> · só {p.nucleo.nome}</span>}
            </span>
            <ApagarItemButton id={p.id} action={apagarProva} confirmMessage="Apagar esta prova?" />
          </div>
        ))}
        {provas.length === 0 && <p className="text-sm text-ink-faint py-1">Nenhuma prova cadastrada.</p>}
        <NovaProvaForm />
      </div>
    </div>
  );
}
