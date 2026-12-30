import type { SupabaseClient } from "@supabase/supabase-js";
import type { UIMessage } from "ai";

import type { Database } from "@/integrations/supabase/types";
import { MAX_CONTEXT_MESSAGES } from "@/lib/chat-limits";

/** Só texto e uso de ferramentas vão para a IA. Anexos e outros papéis ficam de fora. */
function clean(raw: unknown): UIMessage | null {
  const m = raw as Partial<UIMessage> | null;
  if (!m || !Array.isArray(m.parts) || (m.role !== "user" && m.role !== "assistant")) return null;
  const { id = "", role } = m;
  const parts = m.parts.filter(
    (p) =>
      (p?.type === "text" && typeof p.text === "string") ||
      (role === "assistant" && (p?.type === "step-start" || p?.type?.startsWith("tool-"))),
  );
  return parts.length ? { id, role, parts } : null;
}

/**
 * Conversa anterior, da mais antiga para a mais recente. Vem do banco porque o histórico enviado
 * pelo navegador pode ter respostas que o assistente nunca deu.
 */
export async function loadHistory(
  db: SupabaseClient<Database>,
  exceptId: string,
): Promise<UIMessage[]> {
  const { data, error } = await db
    .from("chat_messages")
    .select("message_id, message")
    .order("created_at", { ascending: false })
    .limit(MAX_CONTEXT_MESSAGES);
  if (error) throw error;
  return data
    .filter((r) => r.message_id !== exceptId)
    .map((r) => clean(r.message))
    .filter((m) => m !== null)
    .reverse();
}
