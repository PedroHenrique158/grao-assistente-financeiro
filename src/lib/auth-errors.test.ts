import { AuthApiError, AuthWeakPasswordError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { passwordErrorText } from "./auth-errors";

const weak = (...reasons: ("length" | "characters" | "pwned")[]) =>
  passwordErrorText(
    new AuthWeakPasswordError("Password is known to be weak and easy to guess", 422, reasons),
  );

describe("passwordErrorText", () => {
  it("não fala de tamanho quando a senha é conhecida", () => {
    expect(weak("pwned")).toMatch(/vazamentos/);
    expect(weak("pwned")).not.toMatch(/caracteres|curta/);
  });
  it("explica tamanho, mistura e motivo desconhecido", () => {
    expect(weak("length")).toMatch(/curta/);
    expect(weak("characters")).toMatch(/Misture/);
    expect(weak()).toMatch(/fraca/);
  });
  it("deixa os outros erros para a tela", () => {
    expect(
      passwordErrorText(new AuthApiError("Password login disabled", 422, "signup_disabled")),
    ).toBeNull();
    expect(passwordErrorText(new AuthApiError("same", 422, "same_password"))).toMatch(/diferente/);
  });
});
