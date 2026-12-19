type Aula = {
  id: string;
  diaSemana: string;
  horaInicio: string;
  horaFim: string;
  disciplina: string;
  professor: string;
};

// "Maria Clara da Silva" -> "Maria Clara"
const primeiroESegundoNome = (nome: string) => nome.trim().split(/\s+/).slice(0, 2).join(" ");

const minutos = (h: string) => {
  const [a, b] = h.split(":").map(Number);
  return (a || 0) * 60 + (b || 0);
};

// Grade semanal: uma coluna por dia (na ordem em que aparecem) e blocos posicionados pelo horário.
export function GradeSemanal({ aulas }: { aulas: Aula[] }) {
  if (aulas.length === 0) {
    return <p className="text-sm text-ink-faint">Esta turma ainda não tem horários cadastrados.</p>;
  }
  const dias = [...new Set(aulas.map((a) => a.diaSemana))];
  const inicio = Math.floor(Math.min(...aulas.map((a) => minutos(a.horaInicio))) / 60) * 60;
  const fim = Math.ceil(Math.max(...aulas.map((a) => minutos(a.horaFim))) / 60) * 60;
  const alturaHora = 56;
  const total = ((fim - inicio) / 60) * alturaHora;
  const horas: number[] = [];
  for (let h = inicio; h <= fim; h += 60) horas.push(h);

  return (
    <div>
      <div className="flex">
        <div className="relative w-12 flex-shrink-0" style={{ height: total + 36 }}>
          {horas.map((h) => (
            <div
              key={h}
              className="absolute right-2 font-mono text-[11px] text-ink-faint -translate-y-2"
              style={{ top: ((h - inicio) / 60) * alturaHora + 36 }}
            >
              {String(Math.floor(h / 60)).padStart(2, "0")}:00
            </div>
          ))}
        </div>
        {dias.map((dia) => (
          <div key={dia} className="relative flex-1 min-w-0 border-l border-border" style={{ height: total + 36 }}>
            <div className="sticky top-0 h-9 flex items-center px-2 font-display text-sm bg-surface z-10">{dia}</div>
            {horas.map((h) => (
              <div
                key={h}
                className="absolute left-0 right-0 border-t border-border/70"
                style={{ top: ((h - inicio) / 60) * alturaHora + 36 }}
              />
            ))}
            {aulas
              .filter((a) => a.diaSemana === dia)
              .map((a) => {
                const topo = ((minutos(a.horaInicio) - inicio) / 60) * alturaHora + 36;
                const altura = Math.max(((minutos(a.horaFim) - minutos(a.horaInicio)) / 60) * alturaHora - 4, 28);
                return (
                  <div
                    key={a.id}
                    className="absolute left-1.5 right-1.5 rounded-[10px] bg-yellow text-ink p-2 overflow-hidden shadow-[0_1px_0_rgba(15,27,33,0.15)]"
                    style={{ top: topo, height: altura }}
                  >
                    <div className="font-mono text-[10px] font-bold">
                      {a.horaInicio}–{a.horaFim}
                    </div>
                    <div className="text-xs font-extrabold leading-tight break-words">{a.disciplina}</div>
                    <div className="text-[10px] text-ink/75 leading-tight">{primeiroESegundoNome(a.professor)}</div>
                  </div>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}
