// Monta a grade semanal como SVG (mesma lógica visual da tela), para exportar em JPG.
// A largura cresce com o número de dias: com 2 dias a imagem é mais estreita, sem espaço vazio.

export type AulaGrade = {
  id: string;
  diaSemana: string;
  horaInicio: string;
  horaFim: string;
  disciplina: string;
  professor: string;
};

const COL = 250; // largura de cada dia
const EIXO = 64; // coluna de horas
const CABECALHO = 44; // linha com o nome do dia
const TOPO = 88; // título
const HORA = 96; // altura de uma hora
const PAD = 28;

const minutos = (h: string) => {
  const [a, b] = h.split(":").map(Number);
  return (a || 0) * 60 + (b || 0);
};
const primeiroESegundoNome = (nome: string) => nome.trim().split(/\s+/).slice(0, 2).join(" ");
const escapar = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Quebra um texto em linhas de até `max` caracteres, sem cortar palavras.
function quebrar(texto: string, max: number): string[] {
  const palavras = texto.split(/\s+/);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    if ((atual + " " + p).trim().length > max && atual) {
      linhas.push(atual);
      atual = p;
    } else {
      atual = (atual + " " + p).trim();
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

export function montarSvgGrade(titulo: string, aulas: AulaGrade[]) {
  const dias = [...new Set(aulas.map((a) => a.diaSemana))];
  const inicio = Math.floor(Math.min(...aulas.map((a) => minutos(a.horaInicio))) / 60) * 60;
  const fim = Math.ceil(Math.max(...aulas.map((a) => minutos(a.horaFim))) / 60) * 60;
  const alturaGrade = ((fim - inicio) / 60) * HORA;
  const largura = PAD * 2 + EIXO + dias.length * COL;
  const altura = TOPO + CABECALHO + alturaGrade + PAD;
  const y = (min: number) => TOPO + CABECALHO + ((min - inicio) / 60) * HORA;

  const partes: string[] = [];
  partes.push(
    `<rect width="${largura}" height="${altura}" fill="#ffffff"/>`,
    `<text x="${PAD}" y="${PAD + 26}" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="700" fill="#14161f">${escapar(titulo)}</text>`,
    `<text x="${PAD}" y="${PAD + 50}" font-family="Arial, Helvetica, sans-serif" font-size="13" fill="#6b6f7b">Grade semanal</text>`
  );

  // Linhas de hora e rótulos
  for (let h = inicio; h <= fim; h += 60) {
    const yy = y(h);
    partes.push(
      `<line x1="${PAD + EIXO}" x2="${largura - PAD}" y1="${yy}" y2="${yy}" stroke="#e4e1d2" stroke-width="1"/>`,
      `<text x="${PAD + EIXO - 8}" y="${yy + 4}" text-anchor="end" font-family="Menlo, Consolas, monospace" font-size="11" fill="#6b6f7b">${String(Math.floor(h / 60)).padStart(2, "0")}:00</text>`
    );
  }

  dias.forEach((dia, i) => {
    const x0 = PAD + EIXO + i * COL;
    partes.push(
      `<line x1="${x0}" x2="${x0}" y1="${TOPO}" y2="${TOPO + CABECALHO + alturaGrade}" stroke="#e4e1d2" stroke-width="1"/>`,
      `<text x="${x0 + 10}" y="${TOPO + 28}" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" fill="#14161f">${escapar(dia)}</text>`
    );
    aulas
      .filter((a) => a.diaSemana === dia)
      .forEach((a) => {
        const topo = y(minutos(a.horaInicio));
        const altBloco = Math.max(((minutos(a.horaFim) - minutos(a.horaInicio)) / 60) * HORA - 4, 40);
        const linhas = quebrar(a.disciplina, 26);
        const prof = primeiroESegundoNome(a.professor);
        partes.push(
          `<rect x="${x0 + 8}" y="${topo + 2}" width="${COL - 16}" height="${altBloco}" rx="10" fill="#f19700"/>`,
          `<text x="${x0 + 18}" y="${topo + 18}" font-family="Menlo, Consolas, monospace" font-size="11" font-weight="700" fill="#14161f">${a.horaInicio} às ${a.horaFim}</text>`
        );
        linhas.slice(0, 3).forEach((l, k) =>
          partes.push(
            `<text x="${x0 + 18}" y="${topo + 36 + k * 16}" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="700" fill="#14161f">${escapar(l)}</text>`
          )
        );
        partes.push(
          `<text x="${x0 + 18}" y="${topo + 36 + Math.min(linhas.length, 3) * 16 + 6}" font-family="Arial, Helvetica, sans-serif" font-size="11" fill="#14161f">${escapar(prof)}</text>`
        );
      });
  });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}">${partes.join("")}</svg>`;
  return { svg, largura, altura };
}
