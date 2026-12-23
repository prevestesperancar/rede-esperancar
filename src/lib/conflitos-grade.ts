import { diaPadrao } from "./dias";

// Regras para mudar uma aula ou monitoria de dia ou horário.
export const emMinutos = (hora: string) => {
  const [h, m] = hora.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

export const emHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

type Faixa = { diaSemana: string; horaInicio: string; horaFim: string };
export type AulaDaGrade = Faixa & { id: string; turmaId: string; turma: string; disciplina: string; professorId: string };
export type MonitoriaDaGrade = Faixa & { id: string; turmaId: string | null; disciplina: string | null; professorId: string | null };

// "Sábado 1" e "Sábado 2" se alternam e não batem entre si; "Sábado" vale para os dois.
function mesmoDia(diaA: string, diaB: string) {
  const [a, b] = [diaPadrao(diaA), diaPadrao(diaB)];
  if (a === b) return true;
  return (a === "Sábado" && b.startsWith("Sábado")) || (b === "Sábado" && a.startsWith("Sábado"));
}

// Um compromisso pode começar no minuto em que o outro termina.
const batem = (a: Faixa, b: Faixa) =>
  mesmoDia(a.diaSemana, b.diaSemana) &&
  emMinutos(a.horaInicio) < emMinutos(b.horaFim) &&
  emMinutos(b.horaInicio) < emMinutos(a.horaFim);

// Serve para aula e para monitoria: confere a agenda da turma e a da pessoa responsável.
export function conflitosDe(
  item: Faixa & { id: string; turmaId: string | null; professorId: string | null },
  pessoa: string | null,
  aulas: AulaDaGrade[],
  monitorias: MonitoriaDaGrade[]
): string[] {
  const conflitos: string[] = [];
  const nome = pessoa ?? "A pessoa responsável";
  for (const a of aulas) {
    if (a.id === item.id || !batem(item, a)) continue;
    const faixa = `${a.horaInicio} às ${a.horaFim}`;
    if (a.turmaId === item.turmaId) conflitos.push(`A turma já tem ${a.disciplina} das ${faixa}.`);
    else if (a.professorId === item.professorId) conflitos.push(`${nome} já dá ${a.disciplina} em “${a.turma}” das ${faixa}.`);
  }
  for (const m of monitorias) {
    if (m.id === item.id || !batem(item, m)) continue;
    const faixa = `${m.horaInicio} às ${m.horaFim}`;
    if (m.professorId && m.professorId === item.professorId) conflitos.push(`${nome} já tem monitoria das ${faixa}.`);
    else if (m.turmaId && m.turmaId === item.turmaId) conflitos.push(`A turma já tem monitoria${m.disciplina ? ` de ${m.disciplina}` : ""} das ${faixa}.`);
  }
  return conflitos;
}
