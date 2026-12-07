// Comando de cadastro de administrador: sem senha padrão, com validação dos dados do ambiente.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseAdminInput } from "../src/scripts/admin-input.js";

describe("cadastro do administrador por variáveis de ambiente", () => {
  it("aceita dados válidos e normaliza o e-mail", () => {
    expect(parseAdminInput({ ADMIN_NAME: "Luiz", ADMIN_EMAIL: " Luiz@FeitoEmCodigo.com.br ", ADMIN_PASSWORD: "uma-senha-bem-longa" })).toEqual({
      name: "Luiz",
      email: "luiz@feitoemcodigo.com.br",
      password: "uma-senha-bem-longa",
    });
  });

  it("recusa ausência de senha, senha curta ou repetitiva, e e-mail inválido", () => {
    expect(() => parseAdminInput({ ADMIN_NAME: "Luiz", ADMIN_EMAIL: "luiz@x.com" })).toThrow(/ADMIN_PASSWORD/);
    expect(() => parseAdminInput({ ADMIN_NAME: "Luiz", ADMIN_EMAIL: "luiz@x.com", ADMIN_PASSWORD: "curta" })).toThrow(/12 caracteres/);
    expect(() => parseAdminInput({ ADMIN_NAME: "Luiz", ADMIN_EMAIL: "luiz@x.com", ADMIN_PASSWORD: "aaaaaaaaaaaaaaaa" })).toThrow(/repetitiva/);
    expect(() => parseAdminInput({ ADMIN_NAME: "Luiz", ADMIN_EMAIL: "luiz", ADMIN_PASSWORD: "uma-senha-bem-longa" })).toThrow(/ADMIN_EMAIL/);
  });

  it("nenhuma senha padrão no código do comando", () => {
    const fonte = readFileSync(new URL("../src/scripts/create-admin.ts", import.meta.url), "utf8");
    expect(fonte).not.toMatch(/ADMIN_PASSWORD\s*\?\?|ADMIN_PASSWORD\s*\|\||password\s*[:=]\s*["'`]/);
  });
});
