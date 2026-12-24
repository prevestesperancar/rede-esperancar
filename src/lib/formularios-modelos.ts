import { BAIRROS_RIO, MUNICIPIOS_RJ } from "./rj-localidades";
import type { Campo, TipoPergunta } from "./formularios";

// Modelos baseados nos formulários que a Rede já usava. Os trechos [preencher: …]
// mudam a cada edição: o formulário só abre depois que a coordenação completa todos.
export type Modelo = { inscricao?: "ESTUDANTES" | "VOLUNTARIOS"; titulo: string; descricao: string; mensagemFinal: string; campos: Campo[] };
export const MODELOS = {
  estudantes: { nome: "Inscrição de estudantes", resumo: "Inscrição e matrícula da bolsa em um só formulário." },
  voluntarios: { nome: "Inscrição de voluntários", resumo: "Para professores e equipe de comunicação." },
  atividade: { nome: "Atividade ou passeio", resumo: "Confirmação de presença em eventos." },
} as const;
export type ModeloId = keyof typeof MODELOS;

const p = (id: string, tipo: TipoPergunta, label: string, extra: Partial<Campo> = {}): Campo => ({ id, tipo, label, obrigatorio: true, ...extra });
const secao = (id: string, label: string, ajuda?: string): Campo => ({ id, tipo: "secao", label, obrigatorio: false, ...(ajuda ? { ajuda } : {}) });
const opcional = { obrigatorio: false };

const endereco = (depois: string): Campo[] => [
  secao("s-endereco", "Endereço"),
  p("municipio", "select", "Município", { opcoes: [...MUNICIPIOS_RJ], destinos: { "Rio de Janeiro": "s-bairro" }, destinoPadrao: depois }),
  secao("s-bairro", "Morador do Rio de Janeiro"),
  p("bairro", "select", "Bairro", { opcoes: [...new Set([...BAIRROS_RIO, "Outro (não listado)"])] }),
];

const sobre = (nucleo: string) =>
  `O ${nucleo} é um projeto gratuito, sem fins lucrativos, criado para democratizar o acesso ao ensino superior. Oferecemos aulas preparatórias, orientação pedagógica e acompanhamento educacional.\n\nAs aulas acontecem [preencher: dias, horário e local].`;

// Do meio do ano em diante, as inscrições já são para a turma do ano seguinte.
export function anoDaEdicao(agora = new Date()) {
  const [ano, mes] = agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).split("-").map(Number);
  return mes >= 7 ? ano + 1 : ano;
}

const estudantes = (nucleo: string): Modelo => ({
  inscricao: "ESTUDANTES",
  titulo: `Inscrição – ${nucleo} ${anoDaEdicao()}`,
  descricao: `${sobre(nucleo)}\n\nInscrições abertas de [preencher: início e fim das inscrições]. Participação totalmente gratuita.`,
  mensagemFinal: `Inscrição recebida com sucesso! Fique atento(a) aos canais oficiais do ${nucleo}.`,
  campos: [
    secao("s-identificacao", "Identificação pessoal"),
    p("email", "email", "E-mail"),
    p("nome", "texto", "Nome completo"),
    p("nascimento", "data", "Data de nascimento"),
    p("cpf", "texto", "CPF", { sigiloso: true }),
    p("rg", "texto", "RG", { ...opcional, sigiloso: true }),
    p("genero", "select", "Sexo / Gênero", { opcoes: ["Feminino", "Masculino", "Não-binário", "Prefiro não informar"] }),
    p("raca", "select", "Raça / Cor (autodeclaração)", { opcoes: ["Branca", "Preta", "Parda", "Amarela", "Indígena", "Prefiro não informar"] }),
    p("telefone", "texto", "Telefone / WhatsApp"),
    ...endereco("s-escolaridade"),
    secao("s-escolaridade", "Escolaridade", "Este campo define a ordem de prioridade na seleção."),
    p("situacao", "radio", "Qual é a sua situação escolar atual?", { opcoes: ["Estou regularmente matriculado(a) no 3º ano do Ensino Médio", "Já concluí o Ensino Médio", "Estou regularmente matriculado(a) no 2º ano do Ensino Médio"], outro: true }),
    p("escola", "texto", "Se você está no 2º ou 3º ano: qual o nome da sua escola?", opcional),
    p("publica", "radio", "Você estuda ou estudou em escola pública?", { opcoes: ["Sim", "Não"] }),
    p("enem", "radio", "Já realizou o ENEM ou algum vestibular anteriormente?", { opcoes: ["Sim, já realizei", "Não, será minha primeira vez"] }),
    p("curso", "texto", "Qual curso pretende ingressar na universidade?", { ajuda: "Ex.: História, Direito, Engenharia, Pedagogia, ainda não decidi..." }),
    secao("s-renda", "Informações socioeconômicas"),
    p("renda", "select", "Renda familiar mensal per capita", {
      ajuda: "Divida a renda total da família pelo número de pessoas que moram na mesma casa.",
      opcoes: ["Até R$ 218", "De R$ 218 a R$ 500", "De R$ 500 a R$ 1.000", "De R$ 1.000 a R$ 2.000", "Acima de R$ 2.000", "Prefiro não informar"],
    }),
    p("pessoas", "select", "Quantas pessoas moram na sua casa (incluindo você)?", { opcoes: ["1", "2", "3", "4", "5", "6 ou mais"] }),
    p("trabalha", "radio", "Atualmente você trabalha?", { opcoes: ["Sim, em período integral", "Sim, em meio período", "Não trabalho"] }),
    secao("s-motivacao", "Disponibilidade e motivação"),
    p("disponibilidade", "radio", "Confirmo que tenho disponibilidade para frequentar as aulas [preencher: dias e local]", {
      ajuda: "Atenção: a disponibilidade é requisito obrigatório. Candidatos sem disponibilidade não poderão ser selecionados.",
      opcoes: ["Sim, tenho disponibilidade", "Não tenho disponibilidade"],
    }),
    p("motivacao", "textarea", `Por que você quer participar do ${nucleo}?`, { ...opcional, ajuda: "Conte brevemente sua motivação e o que espera do projeto." }),
    secao("s-bolsa", "Bolsa"),
    p("bolsa", "radio", "Se tiver a oportunidade de receber a bolsa, você deseja?", {
      opcoes: ["Sim", "Não"], destinos: { Sim: "s-bolsa-dados", Não: "s-aceite" },
    }),
    secao("s-bolsa-dados", "Matrícula da bolsa", "Atenção ao preenchimento de dados: qualquer erro pode afetar o recebimento das bolsas. Caso tenha dúvidas, entre em contato com a equipe do pré-vestibular."),
    p("mae", "texto", "Nome da mãe"),
    p("anexo-rg", "arquivo", "Anexe seu RG"),
    p("anexo-cpf", "arquivo", "Anexe seu CPF"),
    p("cep", "texto", "CEP"),
    p("endereco", "textarea", "Endereço completo (rua, número, complemento)"),
    p("anexo-residencia", "arquivo", "Comprovante de residência", { ajuda: "Caso não tenha, faça uma carta a próprio punho." }),
    secao("s-conta", "Conta bancária", "Informe os dados corretamente."),
    p("banco", "texto", "Banco", { sigiloso: true }),
    p("agencia", "texto", "Agência e dígito", { sigiloso: true }),
    p("conta", "texto", "Conta e dígito", { sigiloso: true }),
    p("anexo-conta", "arquivo", "Envie o comprovante bancário"),
    secao("s-aceite", "Declarações e aceite"),
    p("termos", "checkboxes", "Aceite dos termos", {
      opcoes: [`Li e aceito integralmente os termos do Edital de Inscrição de Alunos ${anoDaEdicao()} do ${nucleo}, declarando que todas as informações prestadas são verdadeiras e de minha inteira responsabilidade. Estou ciente de que informações falsas poderão resultar no indeferimento da inscrição ou desligamento do projeto.`],
    }),
    p("lgpd", "checkboxes", "Uso dos dados pessoais", {
      opcoes: ["Autorizo o uso dos meus dados pessoais para fins de gestão, seleção e comunicação do projeto, conforme a Lei Geral de Proteção de Dados – LGPD (Lei nº 13.709/2018)."],
    }),
  ],
});

const voluntarios = (nucleo: string): Modelo => ({
  inscricao: "VOLUNTARIOS",
  titulo: `Inscrição de Voluntários – ${nucleo} ${anoDaEdicao()}`,
  descricao: `Que bom ter você aqui! Este formulário é o primeiro passo para fazer parte do nosso pré-vestibular social.\n\n${sobre(nucleo)}\n\nInscrições para voluntários de [preencher: início e fim das inscrições].`,
  mensagemFinal: `Inscrição recebida com sucesso! Fique atento(a) aos canais oficiais do ${nucleo}.`,
  campos: [
    secao("s-identificacao", "Identificação pessoal"),
    p("email", "email", "E-mail"),
    p("nome", "texto", "Nome completo"),
    p("telefone", "texto", "Telefone / WhatsApp"),
    ...endereco("s-area"),
    secao("s-area", "Área de atuação"),
    p("area", "radio", "Área de atuação para a qual se inscreve:", { opcoes: ["Professor(a) voluntário(a)", "Comunicação"], destinos: { "Professor(a) voluntário(a)": "s-disciplina", Comunicação: "s-formacao" } }),
    secao("s-disciplina", "Disciplina"),
    p("disciplina", "checkboxes", "Disciplina para a qual se inscreve:", {
      opcoes: ["Língua Portuguesa", "Matemática", "Redação", "Biologia", "Química", "Física", "História", "Geografia", "Sociologia", "Filosofia", "Língua Estrangeira (Inglês)", "Língua Estrangeira (Espanhol)"],
      outro: true,
    }),
    secao("s-formacao", "Formação"),
    p("graduacao", "texto", "Curso de graduação (atual ou concluído)"),
    p("instituicao", "texto", "Instituição de ensino"),
    p("situacao", "radio", "Situação acadêmica:", { opcoes: ["Cursando (a partir do 3º período)", "Concluído(a)"] }),
    p("periodo", "texto", "Período atual (preencher apenas se ainda cursando)", opcional),
    secao("s-curriculo", "Currículo", "Responda com calma e sinceridade, queremos conhecer você de verdade. Não existe resposta certa ou errada."),
    p("porque", "textarea", "Por que decidiu ser voluntário(a)? Você já atuou como voluntário(a) anteriormente? Onde?", opcional),
    p("conjuntura", "textarea", "Qual sua análise de conjuntura sobre a situação da educação no estado do Rio de Janeiro?", opcional),
    p("experiencia", "textarea", "Você possui alguma experiência em sala de aula ou em projetos relacionados à educação?", opcional),
    p("motivacao", "textarea", `Por que você quer participar do ${nucleo}?`, { ...opcional, ajuda: "Conte brevemente sua motivação e o que espera do projeto." }),
    secao("s-aceite", "Declarações e aceite"),
    p("termos", "checkboxes", "Declaro que as informações fornecidas neste formulário são verdadeiras e correspondem à minha realidade no momento do preenchimento. Estou ciente de que minha participação no projeto é de caráter voluntário, sem vínculo empregatício, trabalhista, previdenciário ou de qualquer outra natureza com o projeto, a [preencher: instituição parceira] ou quaisquer de seus parceiros. Comprometo-me a agir com responsabilidade, respeito, ética e colaboração, alinhando-me aos valores e objetivos do projeto social, bem como a comunicar previamente caso não possa cumprir com as atividades assumidas.", {
      opcoes: ["Li e concordo com os termos acima."],
    }),
  ],
});

const atividade = (_: string, nucleos: string[]): Modelo => ({
  titulo: "[preencher: nome da atividade]",
  descricao: "[preencher: convite para a atividade]\n\nData: [preencher: data]\nHorário de encontro: [preencher: horário]\nPonto de encontro: [preencher: local e endereço]\n\nPara participar, basta preencher este formulário e confirmar sua presença.",
  mensagemFinal: "Presença confirmada! Esperamos você.",
  campos: [
    p("email", "email", "E-mail"),
    p("nome", "texto", "Nome completo"),
    p("origem", "radio", "Você faz parte de algum dos Prés Esperançar ou veio de fora?", { opcoes: [...nucleos.map((n) => `Sim, sou do ${n}`), "Sou convidado ou vim pelo post do Instagram"] }),
    p("emergencia", "texto", "Um telefone de contato para emergência (deixar nome e telefone)"),
    p("ciencia", "radio", "Ao preencher este formulário, confirmo minha participação na atividade e declaro estar ciente das informações descritas no início deste formulário (data, horário e ponto de encontro). Estou ciente da importância de respeitar o horário estabelecido e me comprometo a comparecer ao local de encontro com pontualidade, seguir as orientações da equipe responsável e comunicar previamente à organização caso não possa mais participar.", {
      opcoes: ["Declaro estar ciente das informações acima e confirmo minha presença."],
    }),
  ],
});

const MONTAR: Record<ModeloId, (nucleo: string, nucleos: string[]) => Modelo> = { estudantes, voluntarios, atividade };
export const montarModelo = (id: ModeloId, nucleo: string, nucleos: string[]) => MONTAR[id](nucleo, nucleos);
