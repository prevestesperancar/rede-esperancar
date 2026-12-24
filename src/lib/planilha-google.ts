import ExcelJS from "exceljs";

function texto(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v !== "object") return String(v);
  if ("richText" in v) return v.richText.map((r) => r.text).join("");
  if ("text" in v) return texto(v.text as ExcelJS.CellValue);
  if ("result" in v) return texto(v.result as ExcelJS.CellValue);
  return "";
}

// O endereço sai do cadastro do núcleo; aqui só se aproveita o código da planilha.
export async function abrirPlanilha(url: string): Promise<string[][][] | null> {
  const id = url.match(/\/spreadsheets\/d\/([\w-]{20,})/)?.[1];
  if (!id) return null;
  const r = await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`, { signal: AbortSignal.timeout(25_000), cache: "no-store" });
  if (!r.ok || !r.headers.get("content-type")?.includes("spreadsheetml")) return null;
  const livro = new ExcelJS.Workbook();
  await livro.xlsx.load(await r.arrayBuffer());
  return livro.worksheets.map((aba) => {
    const linhas: string[][] = [];
    aba.eachRow((l) => {
      const c: string[] = [];
      for (let i = 1; i <= Math.min(l.cellCount, 60); i++) c.push(texto(l.getCell(i).value));
      linhas.push(c);
    });
    return linhas;
  });
}
