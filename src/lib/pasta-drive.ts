export type SituacaoPasta = "aberta" | "fechada" | "inexistente" | "indisponivel";

// Monta o endereço da pasta só com o ID, para o servidor nunca acessar uma URL livre digitada pela pessoa.
export function enderecoPastaDrive(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== "drive.google.com") return null;
  const id = url.pathname.match(/^\/drive\/(?:u\/\d+\/)?folders\/([A-Za-z0-9_-]{10,})\/?$/)?.[1];
  if (!id) return null;
  // Pastas antigas só abrem com a resourcekey que vem no link.
  const chave = url.searchParams.get("resourcekey");
  return `https://drive.google.com/drive/folders/${id}${chave ? `?resourcekey=${encodeURIComponent(chave)}` : ""}`;
}

// Abre a pasta sem login: 200 = qualquer pessoa com o link vê; redirecionamento para o login = restrita.
export async function conferirPastaDrive(endereco: string): Promise<SituacaoPasta> {
  try {
    const r = await fetch(endereco, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(10_000) });
    await r.body?.cancel();
    if (r.status === 200) return "aberta";
    if (r.status === 404) return "inexistente";
    if (r.status === 401 || r.status === 403) return "fechada";
    if ((r.headers.get("location") ?? "").startsWith("https://accounts.google.com/")) return "fechada";
    return "indisponivel";
  } catch {
    return "indisponivel";
  }
}
