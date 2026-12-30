import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { roundCents } from "@/lib/finance";

// Alterações usadas pelas telas e pelo assistente. Sem erro não quer dizer que algo mudou:
// o banco aceita alterar zero linhas. Por isso cada função confere o que voltou.

type Db = SupabaseClient<Database>;
type TxPatch = Database["public"]["Tables"]["transactions"]["Update"];
export type MutationResult<T = object> = ({ ok: true } & T) | { ok: false; erro: string };

const fail = (erro: string) => ({ ok: false as const, erro });
const TX_GONE = "Lançamento não encontrado. Ele pode já ter sido apagado.";
const GOAL_GONE = "Meta não encontrada. Ela pode já ter sido apagada.";
export const BAD_AMOUNT = "O valor precisa ser maior que zero.";

export async function updateTransaction(
  db: Db,
  id: string,
  patch: TxPatch,
): Promise<MutationResult> {
  if (!Object.keys(patch).length) return fail("Nenhuma alteração informada.");
  const clean = { ...patch };
  if (clean.amount !== undefined) {
    clean.amount = roundCents(clean.amount);
    if (!(clean.amount > 0)) return fail(BAD_AMOUNT);
  }
  const { data, error } = await db.from("transactions").update(clean).eq("id", id).select("id");
  if (error) return fail(error.message);
  return data.length ? { ok: true } : fail(TX_GONE);
}

export async function deleteTransaction(db: Db, id: string): Promise<MutationResult> {
  const { data, error } = await db.from("transactions").delete().eq("id", id).select("id");
  if (error) return fail(error.message);
  return data.length ? { ok: true } : fail(TX_GONE);
}

/** Soma a partir do valor atual no banco e só grava se ninguém o mudou nesse meio-tempo. */
export async function addToGoal(
  db: Db,
  id: string,
  amount: number,
): Promise<MutationResult<{ saved: number }>> {
  const value = roundCents(amount);
  if (!(value > 0)) return fail(BAD_AMOUNT);
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: goal, error } = await db
      .from("goals")
      .select("saved_amount")
      .eq("id", id)
      .maybeSingle();
    if (error) return fail(error.message);
    if (!goal) return fail(GOAL_GONE);
    const saved = roundCents(Number(goal.saved_amount) + value);
    const { data, error: updateError } = await db
      .from("goals")
      .update({ saved_amount: saved })
      .eq("id", id)
      .eq("saved_amount", goal.saved_amount)
      .select("id");
    if (updateError) return fail(updateError.message);
    if (data.length) return { ok: true, saved };
  }
  return fail("A meta mudou enquanto eu guardava. Tente de novo.");
}
