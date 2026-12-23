// Links internos do núcleo. O cliente do Prisma nunca os traz por padrão (ver prisma.ts):
// quem precisa tem que pedir com `select`, só depois de conferir o papel da pessoa.
// `pastaDriveUrl` é exclusivo da coordenação do próprio núcleo.
export const NUCLEO_CAMPOS_PRIVADOS = {
  pastaDriveUrl: true,
  googleSheetsUrl: true,
  linkMonitoriaProfessor: true,
  linkApoioPsicossocial: true,
} as const;

// Únicos campos que as listagens do site público recebem.
export const NUCLEO_CAMPOS_PUBLICOS = {
  id: true,
  nome: true,
  slug: true,
  cidade: true,
  estado: true,
  bairro: true,
  endereco: true,
  fotoUrl: true,
  instagram: true,
  latitude: true,
  longitude: true,
} as const;
