import { redirect } from "next/navigation";
import { CabecalhoNucleo } from "@/components/gestao/CabecalhoNucleo";
import { Drive } from "@/components/drive/Drive";
import { VISTAS, type Vista } from "@/lib/drive";
import { usuarioDoDrive } from "@/lib/drive-acesso";
import { arquivarPendentes } from "@/lib/drive-site";
import { driveLigado } from "@/lib/drive-armazem";
import { getNucleoNome } from "@/lib/queries/gestao";
import { verDrive } from "@/lib/queries/drive";

export const metadata = { title: "Drive" };

export default async function DrivePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await usuarioDoDrive();
  if (!u || !(await driveLigado())) redirect("/gestao");
  const q = await searchParams;
  const texto = (k: string) => (typeof q[k] === "string" ? q[k].slice(0, 200).trim() : "");
  const pedida = texto("ver") as Vista;
  const padrao: Vista = u.coordenacao ? "meu" : "compartilhados";
  const restrita = !u.coordenacao && ["meu", "lixeira", "atividade"].includes(pedida);
  const vista = VISTAS.includes(pedida) && !restrita ? pedida : padrao;
  const pasta = texto("pasta") || null;
  const busca = texto("q");
  if (u.coordenacao) await arquivarPendentes(u.nucleoId);
  const [nucleoNome, dados] = await Promise.all([getNucleoNome(u.nucleoId), verDrive(u, vista, pasta, busca, texto("arquivo") || null)]);

  return (
    <div>
      <CabecalhoNucleo nome={nucleoNome} />
      <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-[0.98] tracking-tight mb-5">Drive</h1>
      <Drive key={texto("arquivo") || "drive"} dados={dados} vista={vista} pastaId={pasta} busca={busca} coordenacao={u.coordenacao} />
    </div>
  );
}
