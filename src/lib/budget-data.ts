import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import type { BudgetData, BudgetTx, Occurrence, PlannedItem } from "@/lib/budget";
import { previousMonthKey, roundCents, todayBR } from "@/lib/finance";
import { BAD_AMOUNT, type MutationResult } from "@/lib/mutations";

// Leitura e gravação do disponível por dia, usadas pela tela e pelo assistente.

type Db = SupabaseClient<Database>;
const PAGE = 1000;

/** null quando a pessoa ainda não informou o saldo. */
export async function loadBudget(db: Db): Promise<BudgetData | null> {
  const [base, items] = await Promise.all([
    db.from("budgets").select("balance, set_at").maybeSingle(),
    db.from("planned_items").select("id, kind, name, amount, due_day, month, created_at"),
  ]);
  if (base.error) throw base.error;
  if (items.error) throw items.error;
  if (!base.data) return null;

  // Desde o saldo informado, e sempre o mês passado inteiro, para saber o que já foi pago.
  const previous = `${previousMonthKey(todayBR().slice(0, 7))}-01`;
  const start = todayBR(new Date(base.data.set_at));
  const since = start < previous ? start : previous;
  const txs: BudgetTx[] = [];
  // O banco devolve no máximo mil linhas por vez; sem paginar, o saldo sairia errado em silêncio.
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("transactions")
      .select(
        "id, type, amount, category, description, occurred_on, created_at, planned_item_id, planned_month",
      )
      .gte("occurred_on", since)
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    txs.push(...data.map((t) => ({ ...t, amount: Number(t.amount) }) as BudgetTx));
    if (data.length < PAGE) break;
  }
  return {
    base: { balance: Number(base.data.balance), set_at: base.data.set_at },
    items: items.data.map((i) => ({ ...i, amount: Number(i.amount) }) as PlannedItem),
    txs,
  };
}

/** Itens cadastrados, mesmo antes de haver saldo (durante o primeiro cadastro). */
export async function loadPlannedItems(db: Db): Promise<PlannedItem[]> {
  const { data, error } = await db
    .from("planned_items")
    .select("id, kind, name, amount, due_day, month, created_at")
    .order("due_day", { ascending: true });
  if (error) throw error;
  return data.map((i) => ({ ...i, amount: Number(i.amount) }) as PlannedItem);
}

export async function saveBalance(
  db: Db,
  userId: string,
  balance: number,
): Promise<MutationResult> {
  const { error } = await db
    .from("budgets")
    .upsert(
      { user_id: userId, balance: roundCents(balance), set_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
  return error ? { ok: false, erro: error.message } : { ok: true };
}

export type PlannedInput = Pick<PlannedItem, "kind" | "name" | "amount" | "due_day" | "month">;

export async function savePlanned(
  db: Db,
  userId: string,
  input: PlannedInput,
  id?: string,
): Promise<MutationResult> {
  const row = { ...input, name: input.name.trim(), amount: roundCents(input.amount) };
  if (!row.name) return { ok: false, erro: "Dê um nome." };
  if (!(row.amount > 0)) return { ok: false, erro: BAD_AMOUNT };
  if (!Number.isInteger(row.due_day) || row.due_day < 1 || row.due_day > 31)
    return { ok: false, erro: "O dia precisa ser de 1 a 31." };
  const { data, error } = id
    ? await db.from("planned_items").update(row).eq("id", id).select("id")
    : await db
        .from("planned_items")
        .insert({ ...row, user_id: userId })
        .select("id");
  if (error) return { ok: false, erro: error.message };
  return data.length ? { ok: true } : { ok: false, erro: "Não encontrei esse item." };
}

export async function deletePlanned(db: Db, id: string): Promise<MutationResult> {
  const { data, error } = await db.from("planned_items").delete().eq("id", id).select("id");
  if (error) return { ok: false, erro: error.message };
  return data.length ? { ok: true } : { ok: false, erro: "Não encontrei esse item." };
}

/**
 * Marca como paga ou recebida: liga a um lançamento que já existe ou cria um novo.
 * O banco garante que a mesma conta não seja paga duas vezes no mesmo mês.
 */
export async function settlePlanned(
  db: Db,
  userId: string,
  o: Pick<Occurrence, "item" | "month">,
  how: { txId: string } | { amount: number },
): Promise<MutationResult> {
  const link = { planned_item_id: o.item.id, planned_month: o.month };
  if ("amount" in how && !(roundCents(how.amount) > 0)) return { ok: false, erro: BAD_AMOUNT };
  const bill = o.item.kind === "conta";
  const { data, error } =
    "txId" in how
      ? await db
          .from("transactions")
          .update(link)
          .eq("id", how.txId)
          .is("planned_item_id", null)
          .select("id")
      : await db
          .from("transactions")
          .insert({
            ...link,
            user_id: userId,
            type: bill ? "despesa" : "receita",
            amount: roundCents(how.amount),
            category: bill ? "Moradia" : "Salário",
            description: o.item.name,
            occurred_on: todayBR(),
          })
          .select("id");
  if (error)
    return { ok: false, erro: error.code === "23505" ? "Isso já estava marcado." : error.message };
  return data.length ? { ok: true } : { ok: false, erro: "Não encontrei esse lançamento." };
}
