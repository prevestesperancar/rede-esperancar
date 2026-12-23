// Gera um .zip simples (sem compressão) no navegador, com nomes em UTF-8.
const TABELA = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(dados: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < dados.length; i++) c = TABELA[(c ^ dados[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function montarZip(arquivos: { caminho: string; dados: Uint8Array<ArrayBuffer> }[]): Blob {
  const partes: BlobPart[] = [];
  const indice: Uint8Array<ArrayBuffer>[] = [];
  let posicao = 0;
  for (const { caminho, dados } of arquivos) {
    const nome = new TextEncoder().encode(caminho);
    const crc = crc32(dados);
    const cabecalho = (central: boolean) => {
      const v = new DataView(new ArrayBuffer(central ? 46 : 30));
      let p = 0;
      const u16 = (n: number) => { v.setUint16(p, n, true); p += 2; };
      const u32 = (n: number) => { v.setUint32(p, n, true); p += 4; };
      u32(central ? 0x02014b50 : 0x04034b50);
      if (central) u16(20);
      u16(20); u16(0x0800); u16(0); u16(0); u16(0x21);
      u32(crc); u32(dados.length); u32(dados.length);
      u16(nome.length); u16(0);
      if (central) { u16(0); u16(0); u16(0); u32(0); u32(posicao); }
      const inteiro = new Uint8Array(v.byteLength + nome.length);
      inteiro.set(new Uint8Array(v.buffer));
      inteiro.set(nome, v.byteLength);
      return inteiro;
    };
    const local = cabecalho(false);
    indice.push(cabecalho(true));
    partes.push(local, dados);
    posicao += local.length + dados.length;
  }
  const tamanhoIndice = indice.reduce((n, i) => n + i.length, 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true);
  fim.setUint16(8, arquivos.length, true);
  fim.setUint16(10, arquivos.length, true);
  fim.setUint32(12, tamanhoIndice, true);
  fim.setUint32(16, posicao, true);
  return new Blob([...partes, ...indice, fim.buffer], { type: "application/zip" });
}

export function salvarNoComputador(blob: Blob, nome: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
