// Seções do site que aceitam fotos. Valor = chave guardada no banco.
export const SECOES_FOTO = [
  { valor: "monitorias", rotulo: "Monitorias" },
  { valor: "eventos", rotulo: "Eventos" },
  { valor: "quem-somos", rotulo: "Quem somos" },
] as const;

export type SecaoFoto = (typeof SECOES_FOTO)[number]["valor"];
