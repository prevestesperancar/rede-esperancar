// Dias e horários em que a turma acontece. O texto mostrado no site ("periodo") é montado daqui.
export const DIAS = [
  { id: "seg", curto: "Seg", nome: "segunda", busca: /segunda|\bseg\b/ },
  { id: "ter", curto: "Ter", nome: "terça", busca: /ter[cç]a|\bter\b/ },
  { id: "qua", curto: "Qua", nome: "quarta", busca: /quarta|\bqua\b/ },
  { id: "qui", curto: "Qui", nome: "quinta", busca: /quinta|\bqui\b/ },
  { id: "sex", curto: "Sex", nome: "sexta", busca: /sexta|\bsex\b/ },
  { id: "sab", curto: "Sáb", nome: "sábado", busca: /s[aá]bado|\bs[aá]b\b/ },
  { id: "dom", curto: "Dom", nome: "domingo", busca: /domingo|\bdom\b/ },
] as const;

// Dias usados na grade de aulas (o sábado alterna entre duas semanas).
export const DIAS_GRADE = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado 1", "Sábado 2", "Domingo"];

export type HorarioDia = { dia: string; inicio: string; fim: string };

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export const horaValida = (hora: string) => HORA.test(hora);

// Conferência única de dia e horário para aulas e monitorias.
export function erroNaFaixa(dia: string, inicio: string, fim: string, diasValidos: string[]): string | null {
  if (!dia || !inicio || !fim) return "Preencha dia e horário.";
  if (!diasValidos.includes(dia)) return "Escolha um dia da lista.";
  if (!HORA.test(inicio) || !HORA.test(fim)) return "Use o horário no formato 09:00.";
  if (fim <= inicio) return "O término precisa ser depois do início.";
  return null;
}

const posicao = (dia: string) => DIAS.findIndex((d) => d.id === dia);

export function ordenarHorarios(horarios: HorarioDia[]) {
  return [...horarios].sort((a, b) => posicao(a.dia) - posicao(b.dia));
}

export function erroNosHorarios(horarios: HorarioDia[]): string | null {
  if (horarios.length === 0) return "Escolha pelo menos um dia da semana.";
  if (new Set(horarios.map((h) => h.dia)).size !== horarios.length) return "Há um dia repetido.";
  for (const h of horarios) {
    const dia = DIAS[posicao(h.dia)];
    if (!dia) return "Dia da semana inválido.";
    if (!HORA.test(h.inicio) || !HORA.test(h.fim)) return `Preencha o horário de início e de término de ${dia.nome}.`;
    if (h.fim <= h.inicio) return `Em ${dia.nome}, o término precisa ser depois do início.`;
  }
  return null;
}

// Aceita o que veio do formulário ou do banco e descarta o que não tiver o formato certo.
export function lerHorarios(valor: unknown): HorarioDia[] {
  let dados = valor;
  if (typeof valor === "string") {
    try {
      dados = JSON.parse(valor);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(dados)) return [];
  return ordenarHorarios(
    dados
      .filter((h) => h && typeof h.dia === "string" && typeof h.inicio === "string" && typeof h.fim === "string")
      .map(({ dia, inicio, fim }) => ({ dia, inicio, fim }))
  );
}

function juntarDias(dias: string[]) {
  const p = dias.map(posicao);
  if (p.length === 7) return "todos os dias";
  const nomes = p.map((i) => DIAS[i].nome);
  if (p.length >= 3 && p[p.length - 1] - p[0] === p.length - 1) return `${nomes[0]} a ${nomes[nomes.length - 1]}`;
  return nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

export function textoDosHorarios(horarios: HorarioDia[]): string {
  const grupos = new Map<string, string[]>();
  for (const h of ordenarHorarios(horarios)) {
    const faixa = `${h.inicio} às ${h.fim}`;
    grupos.set(faixa, [...(grupos.get(faixa) ?? []), h.dia]);
  }
  const texto = [...grupos].map(([faixa, dias]) => `${juntarDias(dias)}, ${faixa}`).join("; ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Turmas antigas só têm texto livre: aproveita os dias que der para reconhecer.
export function diasDoTexto(texto: string): HorarioDia[] {
  const t = texto.toLowerCase();
  return DIAS.filter((d) => d.busca.test(t)).map((d) => ({ dia: d.id, inicio: "", fim: "" }));
}
