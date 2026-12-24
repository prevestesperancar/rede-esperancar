// Passa a resposta do formulário para o cadastro do estudante.
import { camposAtivos, textoDaResposta, type Campo, type Respostas } from "./formularios";
import { dadosDaPessoa } from "./inscricoes";

const simNao = (t: string) => (/^sim\b/i.test(t) ? true : /^n[ãa]o\b/i.test(t) ? false : undefined);

// Os modelos têm códigos fixos; nos formulários feitos do zero vale o texto da pergunta.
export function perfilDaResposta(campos: Campo[], r: Respostas) {
  // Dado sigiloso (CPF, RG, conta) nunca vai para o cadastro.
  const perguntas = camposAtivos(campos).filter((c) => c.tipo !== "secao" && c.tipo !== "arquivo" && !c.sigiloso);
  const ler = (id: string, rotulo: RegExp) => {
    const c = perguntas.find((x) => x.id === id) ?? perguntas.find((x) => rotulo.test(x.label));
    return (c ? textoDaResposta(r[c.id]).trim() : "") || undefined;
  };
  const nascimento = dadosDaPessoa(campos, r).nascimento;
  const pessoas = Number.parseInt(ler("pessoas", /quantas pessoas/i) ?? "", 10);
  return {
    dataNascimento: /^\d{4}-\d{2}-\d{2}$/.test(nascimento) ? new Date(`${nascimento}T00:00:00Z`) : undefined,
    sexoGenero: ler("genero", /g[êe]nero/i),
    racaCor: ler("raca", /ra[çc]a/i),
    municipio: ler("municipio", /munic[íi]pio/i),
    bairro: ler("bairro", /^\s*bairro/i),
    situacaoEscolar: ler("situacao", /situa[çc][ãa]o escolar/i),
    escola: ler("escola", /nome da (sua )?escola/i),
    escolaPublica: simNao(ler("publica", /escola p[úu]blica/i) ?? ""),
    jaFezEnem: simNao(ler("enem", /enem/i) ?? ""),
    cursoDesejado: ler("curso", /qual curso/i),
    rendaFamiliar: ler("renda", /renda/i),
    pessoasEmCasa: pessoas > 0 && pessoas < 100 ? pessoas : undefined,
    trabalha: simNao(ler("trabalha", /trabalha/i) ?? ""),
    motivacao: ler("motivacao", /por que (voc[êe] )?quer/i),
  };
}

// Irmãos às vezes usam o mesmo e-mail: o primeiro nome precisa bater para usar a conta que já existe.
export function mesmaPessoa(a: string, b: string) {
  const primeiro = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().split(/\s+/)[0];
  return primeiro(a) === primeiro(b);
}
