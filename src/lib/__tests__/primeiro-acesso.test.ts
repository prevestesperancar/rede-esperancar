import { describe, expect, it } from "vitest";
import { errosDosLinks } from "../primeiro-acesso";

const certos = {
  pastaDriveUrl: "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing",
  googleSheetsUrl: "https://docs.google.com/spreadsheets/d/1AbC-dEf_9/edit#gid=0",
  instagram: "https://www.instagram.com/rede.esperancar/?hl=pt",
};

describe("errosDosLinks", () => {
  it("libera quando os três links estão certos", () => expect(errosDosLinks(certos)).toEqual({}));
  it("exige os três links", () =>
    expect(Object.keys(errosDosLinks({ pastaDriveUrl: "", googleSheetsUrl: " ", instagram: "" }))).toHaveLength(3));
  it.each([
    ["pastaDriveUrl", "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view"],
    ["googleSheetsUrl", "https://docs.google.com/document/d/1AbC/edit"],
    ["googleSheetsUrl", "javascript:alert(1)"],
    ["instagram", "@redeesperancar"],
    ["instagram", "https://instagram.com/"],
    ["instagram", "https://instagram.com.exemplo.com/rede"],
  ])("recusa %s = %s", (campo, valor) =>
    expect(Object.keys(errosDosLinks({ ...certos, [campo]: valor }))).toEqual([campo]));
});
