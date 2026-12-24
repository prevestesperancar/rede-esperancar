// Conteúdo da página de cotas. Regras e valores mudam a cada edital:
// revise sempre contra o edital vigente antes de atualizar.
export const COTAS_REVISADO_EM = "23/12/2026";

export type ModalidadeCota = {
  titulo: string;
  itens: string[];
};

export type ProcessoCota = {
  id: "enem" | "uerj";
  nome: string;
  subtitulo: string;
  modalidades: ModalidadeCota[];
  passos: { titulo: string; texto: string }[];
};

export const COTAS: ProcessoCota[] = [
  {
    id: "enem",
    nome: "ENEM / SISU",
    subtitulo: "Cotas federais: 50% das vagas das universidades federais.",
    modalidades: [
      {
        titulo: "Regras principais",
        itens: [
          "Escola pública é o filtro nº 1: para usar qualquer cota da Lei de Cotas, é preciso ter cursado todo o ensino médio em escola pública. Quem fez parte em escola particular, mesmo com bolsa de 100%, não entra.",
          "Metade das cotas exige renda familiar bruta per capita de até 1 salário mínimo; a outra metade não exige renda.",
          "As vagas são divididas proporcionalmente entre pretos, pardos, indígenas, quilombolas e pessoas com deficiência (PcD).",
          "Ampla concorrência primeiro: sua nota é testada na ampla concorrência. Se for suficiente, você passa lá e libera a vaga da cota.",
        ],
      },
    ],
    passos: [
      { titulo: "Faça as provas do ENEM", texto: "Não zere a redação: uma redação zerada elimina a candidatura." },
      { titulo: "Escolha a modalidade no SISU", texto: "Na inscrição, selecione exatamente o perfil em que você se encaixa (ex.: escola pública + baixa renda + preto ou pardo)." },
      { titulo: "Separe a comprovação de escolaridade", texto: "Histórico escolar e certificado de conclusão do ensino médio em escola pública. Serão pedidos na matrícula, se você for aprovado." },
      { titulo: "Separe a comprovação de renda (se escolher baixa renda)", texto: "Folha resumo do CadÚnico atualizada (forma mais simples) ou contracheques, extratos e declaração de IR de todos os moradores." },
      { titulo: "Comprovação específica, se aplicável", texto: "Pretos e pardos: autodeclaração e aprovação na banca de heteroidentificação da universidade. Indígenas e quilombolas: declaração da liderança ou comunidade e documentos da Funai ou da Fundação Palmares. PcD: laudo médico detalhado e avaliação da banca biopsicossocial da universidade." },
    ],
  },
  {
    id: "uerj",
    nome: "UERJ",
    subtitulo: "Cotas estaduais: 45% das vagas. Processo próprio, com regras diferentes do ENEM.",
    modalidades: [
      {
        titulo: "Renda é obrigatória para todos",
        itens: [
          "Diferente do ENEM, qualquer cotista da UERJ, inclusive PcD ou preto e pardo, precisa comprovar carência socioeconômica.",
          "Teto de renda: renda bruta familiar per capita de até R$ 2.431,50, um salário mínimo e meio (edital do Vestibular 2027). É a soma da renda de todos que moram na casa, dividida pelo número de moradores.",
        ],
      },
      {
        titulo: "Divisão das vagas",
        itens: [
          "20%: negros (pretos e pardos), indígenas e quilombolas. Pode ter feito escola particular, desde que cumpra a renda.",
          "20%: estudantes de escola pública (ensino médio inteiro na rede pública).",
          "5%: pessoas com deficiência (PcD) e filhos de policiais e bombeiros do Estado do Rio mortos ou incapacitados em serviço.",
        ],
      },
    ],
    passos: [
      { titulo: "Passe na 1ª fase", texto: "Tire pelo menos o conceito D no Exame de Qualificação. Não há cota nessa etapa." },
      { titulo: "Marque a cota na 2ª fase", texto: "Marque a opção de cota na inscrição do Exame Discursivo e envie os documentos no prazo." },
      { titulo: "Comprove a renda", texto: "Contracheques, extratos bancários, declaração de Imposto de Renda ou declaração de autônomo de todos os adultos da casa." },
      { titulo: "Comprove o perfil", texto: "Escola pública: histórico escolar que prove o ensino médio todo na rede pública. Negros: banca de heteroidentificação (presencial ou por vídeo ou foto, conforme o edital). PcD: laudo médico atualizado, com CID e exames complementares." },
    ],
  },
];
