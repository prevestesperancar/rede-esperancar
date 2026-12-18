// Envio do navegador: pede a URL ao servidor e manda o arquivo direto pro R2.
export async function enviarArquivo(
  rota: string,
  arquivo: File,
  extra: Record<string, string> = {}
): Promise<string> {
  const contentType = arquivo.type || "application/octet-stream";
  const r = await fetch(rota, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nomeArquivo: arquivo.name, contentType, ...extra }),
  });
  const dados = await r.json();
  if (!r.ok) throw new Error(dados.error ?? "Não foi possível preparar o envio.");

  const put = await fetch(dados.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: arquivo,
  });
  if (!put.ok) throw new Error("O envio do arquivo falhou. Tente de novo.");
  return dados.publicUrl as string;
}
