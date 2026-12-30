import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { formatDateBR, inputBRL, type Transaction } from "@/lib/finance";

type Db = SupabaseClient<Database>;

const PAGE = 1000;
const TABLES = {
  perfil: ["profiles", "id"],
  saldo_informado: ["budgets", "user_id"],
  contas_e_entradas: ["planned_items", "id"],
  lancamentos: ["transactions", "id"],
  metas: ["goals", "id"],
  conversas: ["chat_messages", "id"],
} as const;

/** Lê a tabela inteira: o Supabase devolve no máximo mil linhas por consulta. */
async function readAll(db: Db, table: (typeof TABLES)[keyof typeof TABLES][0], key: string) {
  const rows: Record<string, unknown>[] = [];
  for (;;) {
    const { data, error } = await db
      .from(table)
      .select("*")
      .order(key, { ascending: true })
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

/** Tudo o que o Grão guarda sobre a pessoa. A regra de acesso do banco só devolve o que é dela. */
export async function exportAll(db: Db, email: string | undefined) {
  const parts = await Promise.all(
    Object.entries(TABLES).map(async ([name, [table, key]]) => [
      name,
      await readAll(db, table, key),
    ]),
  );
  return {
    exportado_em: new Date().toISOString(),
    email: email ?? null,
    ...Object.fromEntries(parts),
  };
}

const cell = (v: string) => {
  // Texto que começa assim seria executado como fórmula pela planilha.
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

/** Planilha no formato que o Excel em português abre direto: ponto e vírgula, vírgula decimal e BOM. */
export function transactionsCsv(txs: Omit<Transaction, "id">[]): string {
  const rows = [...txs]
    .sort((a, b) => b.occurred_on.localeCompare(a.occurred_on))
    .map((t) =>
      [
        formatDateBR(t.occurred_on),
        t.type,
        t.category,
        cell(t.description),
        // O sinal vai no valor para a soma da coluna dar o saldo.
        (t.type === "despesa" ? "-" : "") + inputBRL(Number(t.amount)).replaceAll(".", ""),
      ].join(";"),
    );
  return "\uFEFF" + ["Data;Tipo;Categoria;Descrição;Valor", ...rows].join("\r\n") + "\r\n";
}

export async function exportCsv(db: Db): Promise<string> {
  return transactionsCsv((await readAll(db, "transactions", "id")) as unknown as Transaction[]);
}

/** Apaga a conta e tudo ligado a ela, numa única operação do banco. */
export async function deleteAccount(db: Db): Promise<boolean> {
  const { error } = await db.rpc("delete_my_account");
  if (error) console.error("delete account failed", error);
  return !error;
}
