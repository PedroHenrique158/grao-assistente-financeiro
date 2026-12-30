type AuthFailure = { code?: string | undefined; reasons?: readonly string[] | undefined };

/** Explica por que o Supabase recusou a senha, ou null se o erro foi outro. */
export function passwordErrorText(error: AuthFailure): string | null {
  if (error.code === "same_password") return "Use uma senha diferente da atual.";
  if (error.code !== "weak_password") return null;
  const reasons = error.reasons ?? [];
  if (reasons.includes("pwned"))
    return "Essa senha é muito comum ou já apareceu em vazamentos. Escolha outra, de preferência uma frase só sua.";
  if (reasons.includes("length")) return "Essa senha é curta demais. Use uma mais longa.";
  if (reasons.includes("characters"))
    return "Misture letras maiúsculas, minúsculas, números e símbolos na senha.";
  return "Essa senha é fraca. Escolha uma mais difícil de adivinhar.";
}
