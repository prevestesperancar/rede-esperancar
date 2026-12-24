import { auth } from "@/lib/auth";
import type { FolhaCertificado } from "@/lib/certificado-pdf";
import { prisma } from "@/lib/prisma";
import { cifrar, decifrar } from "@/lib/sigilo";

export const PODE_CERTIFICAR = ["COORDENACAO", "ADMIN"];

export async function quemCertifica() {
  const u = (await auth())?.user;
  if (!u?.nucleoId || u.precisaTrocarSenha || !PODE_CERTIFICAR.includes(u.role)) return null;
  return { id: u.id, nucleoId: u.nucleoId };
}

export const responderErro = (erro: string, status = 400) => Response.json({ erro }, { status });

export const guardarImagem = (png: Buffer) => cifrar(png.toString("base64")).cifrado;
export function lerImagem(cifrado: string): Buffer | null {
  const png = Buffer.from(String(decifrar({ cifrado })), "base64");
  return png.subarray(1, 4).toString() === "PNG" ? png : null;
}

export const guardarDados = (extras: Record<string, string>) => (Object.keys(extras).length ? cifrar(JSON.stringify(extras)).cifrado : null);
export const lerDados = (cifrado: string | null) => (cifrado ? (JSON.parse(String(decifrar({ cifrado }))) as Record<string, string>) : {});

type Linha = { id: string; nome: string; cargo: string; imagem: string };
// A mesma assinatura vale para muitos certificados: decifra uma vez só.
export function abrirAssinaturas() {
  const abertas = new Map<string, FolhaCertificado["assinatura"]>();
  return (a: Linha | null) => {
    if (!a) return null;
    if (!abertas.has(a.id)) {
      const png = lerImagem(a.imagem);
      if (!png) throw new Error("assinatura ilegível");
      abertas.set(a.id, { id: a.id, nome: a.nome, cargo: a.cargo, png });
    }
    return abertas.get(a.id)!;
  };
}

export async function dadosDoNucleo(id: string) {
  const n = await prisma.nucleo.findUniqueOrThrow({ where: { id }, select: { nome: true, identidade: { select: { logoUrl: true } } } });
  return { nome: n.nome, logoUrl: n.identidade?.logoUrl ?? null };
}

export function entregarPdf(bytes: Uint8Array<ArrayBuffer>, nome: string, baixar: boolean) {
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${baixar ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(nome).replace(/['()*]/g, "")}.pdf`,
      "Cache-Control": "private, no-store",
    },
  });
}
