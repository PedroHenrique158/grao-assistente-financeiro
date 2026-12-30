/** Mensagens por pessoa a cada dia, no horário de Brasília. */
export const DAILY_MESSAGES = 10;
/** Tamanho máximo de uma mensagem, em caracteres. */
export const MAX_MESSAGE_CHARS = 2000;
/** Quanto da conversa vai junto para a IA. O que passa disso, do mais antigo, fica de fora. */
export const MAX_CONTEXT_CHARS = 60_000;
export const MAX_CONTEXT_MESSAGES = 10;

/** Fica com as mensagens mais recentes que cabem no limite. A última sempre fica. */
export function recentThatFit<T>(messages: T[]): T[] {
  let size = 0;
  let start = messages.length;
  while (start > 0 && messages.length - start < MAX_CONTEXT_MESSAGES) {
    size += JSON.stringify(messages[start - 1]).length;
    if (size > MAX_CONTEXT_CHARS && start < messages.length) break;
    start -= 1;
  }
  return messages.slice(start);
}

/** O servidor responde erros como {"error": "texto para a pessoa"}. */
export function chatErrorText(message: string): string {
  try {
    const { error } = JSON.parse(message) as { error?: unknown };
    if (typeof error === "string") return error;
  } catch {
    // Queda de conexão e afins não vêm nesse formato.
  }
  return "Não consegui responder agora. Verifique sua conexão e tente de novo.";
}
