-- Dias por extenso nas monitorias antigas ("Quarta" -> "Quarta-feira").
UPDATE "Monitoria" SET "diaSemana" = trim("diaSemana") || '-feira'
WHERE trim("diaSemana") IN ('Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta');

-- Turmas que tinham o mesmo horário escrito de formas diferentes em texto livre.
UPDATE "Turma" SET "horarios" = '[{"dia":"sab","inicio":"09:00","fim":"17:00"}]'::jsonb, "periodo" = 'Sábado, 09:00 às 17:00'
WHERE "horarios" IS NULL AND trim("periodo") IN ('Sábado 9h às 17h', 'Sábado 09h às 17h');
