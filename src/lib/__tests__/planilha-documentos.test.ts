import { describe, expect, it } from "vitest";
import { acharDocumentos, lerLinhas } from "../planilha-documentos";

describe("CPF e RG da planilha", () => {
  const linhas = lerLinhas([
    [["Nome completo", "CPF", "RG", "Endereço de e-mail"], ["Ana  Lúcia", "529.982.247-25", "12.345.678-9", "ana@x.org"], ["João", "11111111111", "123", "joao@x.org"], ["Bia", "1234567 97", "", "b@x.org"], ["Rui", "52998224725", "", ""]],
    [["RG", "Nome", "CPF"], ["123456789", "ANA LUCIA", "52998224725"], ["", "Rui", "11144477735"]],
    [["Nome completo", "Anexe seu CPF"], ["Ana Lúcia", "arquivo"]],
  ]);
  it("junta pelo nome, em qualquer ordem de coluna, ou pelo e-mail", () => {
    expect(acharDocumentos(linhas, { nome: "ana lúcia", email: "" })).toEqual({ cpf: "529.982.247-25", rg: "123456789" });
    expect(acharDocumentos(linhas, { nome: "Ana L.", email: "ANA@x.org" })).toEqual({ cpf: "529.982.247-25", rg: "12.345.678-9" });
  });
  it("não aceita número inválido nem escolhe entre dois diferentes", () => {
    expect(acharDocumentos(linhas, { nome: "João", email: "" })).toEqual({});
    expect(acharDocumentos(linhas, { nome: "Rui", email: "" })).toEqual({});
    expect(acharDocumentos(linhas, { nome: "Ninguém", email: "" })).toEqual({});
  });
});
