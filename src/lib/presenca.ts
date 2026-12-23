import { DIAS, lerHorarios } from "./horario-turma";
import { emHora, emMinutos } from "./conflitos-grade";

// Uma presença por período: abre no início das aulas e fecha 1 hora antes do fim do período.
export const FECHA_ANTES_MIN = 60;
// Em períodos curtos demais para essa regra, fica aberta pelo menos este tempo.
export const JANELA_MINIMA_MIN = 40;
// Quem começou a tempo ainda consegue terminar o envio.
export const FOLGA_ENVIO_MIN = 3;
// Quem muda a grade avisa por esta etiqueta, para o horário novo valer na hora.
export const ETIQUETA_AGENDA = "agenda-presenca";
export const TAMANHO_MAXIMO_PRESENCA = 3_000_000;

const ORDEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];

export type Momento = { dia: string; semana: string; minutos: number };

export function noBrasil(quando = new Date()): Momento {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(quando)
      .map((x) => [x.type, x.value])
  );
  const dia = `${p.year}-${p.month}-${p.day}`;
  return { dia, semana: semanaDe(dia), minutos: Number(p.hour) * 60 + Number(p.minute) };
}

export const semanaDe = (dia: string) => ORDEM[new Date(`${dia}T12:00:00Z`).getUTCDay()];
export const diaValido = (dia: string) => /^\d{4}-\d{2}-\d{2}$/.test(dia) && !Number.isNaN(Date.parse(`${dia}T12:00:00Z`)) && new Date(`${dia}T12:00:00Z`).toISOString().startsWith(dia);

export const PERIODOS = { MANHA: "manhã", TARDE: "tarde", NOITE: "noite" } as const;
export type PeriodoId = keyof typeof PERIODOS;
export type Periodo = { id: PeriodoId; nome: string; inicio: string; fim: string };
export const periodoValido = (p: unknown): p is PeriodoId | "" => p === "" || (typeof p === "string" && Object.hasOwn(PERIODOS, p));
export const nomeDoPeriodo = (p: string) => (periodoValido(p) && p ? PERIODOS[p] : "dia todo");

type Aula = { diaSemana: string; horaInicio: string; horaFim: string };
const HORA = /^\d{2}:\d{2}$/;

// Sábado tem só manhã e tarde; nos outros dias, o que começa a partir das 17h é noite.
function periodoDe(inicio: number, semana: string): PeriodoId {
  if (inicio < 12 * 60) return "MANHA";
  return semana === "sab" || inicio < 17 * 60 ? "TARDE" : "NOITE";
}

// Vale a grade de aulas; se ela estiver vazia, o horário cadastrado na turma.
export function periodosDoDia(semana: string, aulas: Aula[], horarios: unknown): Periodo[] {
  const dia = DIAS.find((d) => d.id === semana)!;
  let faixas = aulas.filter((a) => dia.busca.test(a.diaSemana.toLowerCase())).map((a) => ({ grupo: a.diaSemana, inicio: a.horaInicio, fim: a.horaFim }));
  if (aulas.length === 0) {
    faixas = lerHorarios(horarios)
      .filter((h) => h.dia === semana)
      // Um horário corrido que atravessa o almoço conta como manhã e tarde.
      .flatMap((h) => (h.inicio < "12:00" && h.fim > "13:00" ? [{ grupo: "", inicio: h.inicio, fim: "12:00" }, { grupo: "", inicio: "13:00", fim: h.fim }] : [{ grupo: "", inicio: h.inicio, fim: h.fim }]));
  }
  const achados = new Map<PeriodoId, Map<string, { inicio: number; fim: number }>>();
  for (const f of faixas) {
    if (!HORA.test(f.inicio) || !HORA.test(f.fim)) continue;
    const [inicio, fim] = [emMinutos(f.inicio), emMinutos(f.fim)];
    const id = periodoDe(inicio, semana);
    const grupos = achados.get(id) ?? achados.set(id, new Map()).get(id)!;
    const g = grupos.get(f.grupo);
    grupos.set(f.grupo, { inicio: Math.min(inicio, g?.inicio ?? inicio), fim: Math.max(fim, g?.fim ?? fim) });
  }
  // "Sábado 1" e "Sábado 2" se alternam: vale o que começa antes e o que termina antes.
  return (Object.keys(PERIODOS) as PeriodoId[]).flatMap((id) => {
    const grupos = [...(achados.get(id)?.values() ?? [])];
    if (grupos.length === 0) return [];
    const inicio = Math.min(...grupos.map((g) => g.inicio));
    const termino = Math.min(...grupos.map((g) => g.fim));
    const fim = Math.max(termino - FECHA_ANTES_MIN, Math.min(termino, inicio + JANELA_MINIMA_MIN));
    return [{ id, nome: PERIODOS[id], inicio: emHora(inicio), fim: emHora(fim) }];
  });
}

export type EstadoJanela = "sem-aula" | "antes" | "aberta" | "encerrada";

export function estadoDaJanela(p: { inicio: string; fim: string } | null | undefined, minutos: number): EstadoJanela {
  if (!p) return "sem-aula";
  if (minutos < emMinutos(p.inicio)) return "antes";
  return minutos < emMinutos(p.fim) ? "aberta" : "encerrada";
}

// A frequência existente guarda o dia assim; usar igual evita dois registros no mesmo dia.
export const dataDaFrequencia = (dia: string) => new Date(`${dia}T00:00:00`);

export const nomeDeArquivo = (nome: string) => nome.replace(/[/\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "-").replace(/\s+/g, " ").trim().slice(0, 120) || "Sem nome";

export const diaLegivel = (dia: string) => dia.split("-").reverse().join("/");
