import { DIAS, lerHorarios } from "./horario-turma";
import { emHora, emMinutos } from "./conflitos-grade";

// Presença com foto: abre no início da primeira aula do dia e fica aberta 20 minutos.
export const JANELA_MIN = 20;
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

type Aula = { diaSemana: string; horaInicio: string };

// Vale a grade de aulas; se ela estiver vazia, o horário cadastrado na turma.
// "Sábado 1" e "Sábado 2" contam como sábado, e vale o horário que começa antes.
export function inicioNoDia(semana: string, aulas: Aula[], horarios: unknown): string | null {
  const dia = DIAS.find((d) => d.id === semana)!;
  const horas = aulas.length
    ? aulas.filter((a) => dia.busca.test(a.diaSemana.toLowerCase())).map((a) => a.horaInicio)
    : lerHorarios(horarios).filter((h) => h.dia === semana).map((h) => h.inicio);
  return horas.filter((h) => /^\d{2}:\d{2}$/.test(h)).sort()[0] ?? null;
}

export type EstadoJanela = "sem-aula" | "antes" | "aberta" | "encerrada";

export function estadoDaJanela(inicio: string | null, minutos: number): EstadoJanela {
  if (!inicio) return "sem-aula";
  const comeca = emMinutos(inicio);
  if (minutos < comeca) return "antes";
  return minutos < comeca + JANELA_MIN ? "aberta" : "encerrada";
}

export const fimDaJanela = (inicio: string) => emHora(emMinutos(inicio) + JANELA_MIN);

// A frequência existente guarda o dia assim; usar igual evita dois registros no mesmo dia.
export const dataDaFrequencia = (dia: string) => new Date(`${dia}T00:00:00`);

export const nomeDeArquivo = (nome: string) => nome.replace(/[/\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "-").replace(/\s+/g, " ").trim().slice(0, 120) || "Sem nome";

export const diaLegivel = (dia: string) => dia.split("-").reverse().join("/");
