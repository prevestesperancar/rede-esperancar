// Regras para mudar uma aula de dia ou horário na grade.
export const emMinutos = (hora: string) => {
  const [h, m] = hora.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

export const emHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

type Faixa = { diaSemana: string; horaInicio: string; horaFim: string };
export type AulaDaGrade = Faixa & { id: string; turmaId: string; turma: string; disciplina: string; professorId: string; professor: string };

// "Sábado 1" e "Sábado 2" se alternam e não batem entre si; "Sábado" vale para os dois.
function mesmoDia(a: string, b: string) {
  if (a === b) return true;
  return (a === "Sábado" && b.startsWith("Sábado")) || (b === "Sábado" && a.startsWith("Sábado"));
}

// Uma aula pode começar no minuto em que a outra termina.
const batem = (a: Faixa, b: Faixa) =>
  mesmoDia(a.diaSemana, b.diaSemana) &&
  emMinutos(a.horaInicio) < emMinutos(b.horaFim) &&
  emMinutos(b.horaInicio) < emMinutos(a.horaFim);

export function conflitosDaAula(aula: AulaDaGrade, outras: AulaDaGrade[], monitoriasDoProfessor: Faixa[]): string[] {
  const conflitos: string[] = [];
  for (const o of outras) {
    if (o.id === aula.id || !batem(aula, o)) continue;
    const faixa = `${o.horaInicio} às ${o.horaFim}`;
    if (o.turmaId === aula.turmaId) conflitos.push(`A turma já tem ${o.disciplina} das ${faixa}.`);
    else if (o.professorId === aula.professorId) conflitos.push(`${aula.professor} já dá ${o.disciplina} em “${o.turma}” das ${faixa}.`);
  }
  for (const m of monitoriasDoProfessor) {
    if (batem(aula, m)) conflitos.push(`${aula.professor} já tem monitoria das ${m.horaInicio} às ${m.horaFim}.`);
  }
  return conflitos;
}
