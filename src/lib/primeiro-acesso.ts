import { enderecoPastaDrive, type SituacaoPasta } from "./pasta-drive";

export type LinksNucleo = { pastaDriveUrl: string; googleSheetsUrl: string; instagram: string };

// Regras dos links do primeiro acesso. Usadas na tela (erro na hora) e de novo no servidor antes de gravar.
export function errosDosLinks(links: LinksNucleo): Partial<LinksNucleo> {
  const erros: Partial<LinksNucleo> = {};
  if (!links.pastaDriveUrl.trim()) erros.pastaDriveUrl = "Informe a pasta do Drive.";
  else if (!enderecoPastaDrive(links.pastaDriveUrl))
    erros.pastaDriveUrl = "Este link não é de uma pasta do Drive. Ele deve começar com https://drive.google.com/drive/folders/.";

  if (!links.googleSheetsUrl.trim()) erros.googleSheetsUrl = "Informe a planilha de inscritos.";
  else if (!/^https:\/\/docs\.google\.com\/spreadsheets\/(u\/\d+\/)?d\/[\w-]+/.test(links.googleSheetsUrl.trim()))
    erros.googleSheetsUrl = "Este link não é de uma planilha. Ele deve começar com https://docs.google.com/spreadsheets/d/.";

  if (!links.instagram.trim()) erros.instagram = "Informe o Instagram do núcleo.";
  else if (!/^https:\/\/(www\.)?instagram\.com\/[\w.]+\/?([?#].*)?$/.test(links.instagram.trim()))
    erros.instagram = "Cole o link do perfil, como https://instagram.com/nomedonucleo.";
  return erros;
}

export const ERRO_PASTA: Record<Exclude<SituacaoPasta, "aberta">, string> = {
  fechada: "A pasta está fechada. No Drive, clique em Compartilhar e, em Acesso geral, escolha “Qualquer pessoa com o link”. Depois confira de novo.",
  inexistente: "Não encontramos essa pasta. Confira se o link está completo e se ela não foi apagada.",
  indisponivel: "Não conseguimos conferir a pasta agora. Tente de novo em alguns minutos.",
};
