import { supabase } from "@/integrations/supabase/client";
import type { Goal, Transaction } from "@/lib/finance";

export async function fetchTransactions(): Promise<Transaction[]> {
  const since = new Date(Date.now() - 200 * 864e5).toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("transactions")
    .select("id, type, amount, category, description, occurred_on")
    .gte("occurred_on", since)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((t) => ({ ...t, amount: Number(t.amount) })) as Transaction[];
}

/** Situação atual de lançamentos citados na conversa. Os apagados vêm como null. */
export async function fetchTransactionsByIds(ids: string[]): Promise<Map<string, Transaction | null>> {
  const found = new Map<string, Transaction | null>(ids.map((id) => [id, null]));
  // Em lotes, para o endereço da consulta não ficar longo demais.
  for (let i = 0; i < ids.length; i += 50) {
    const { data, error } = await supabase
      .from("transactions")
      .select("id, type, amount, category, description, occurred_on")
      .in("id", ids.slice(i, i + 50));
    if (error) throw error;
    for (const t of data ?? []) found.set(t.id, { ...t, amount: Number(t.amount) } as Transaction);
  }
  return found;
}

export async function fetchGoals(): Promise<Goal[]> {
  const { data, error } = await supabase
    .from("goals")
    .select("id, name, target_amount, saved_amount, deadline")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((g) => ({ ...g, target_amount: Number(g.target_amount), saved_amount: Number(g.saved_amount) }));
}
