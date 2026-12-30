import { describe, expect, it } from "vitest";

import { exportAll, transactionsCsv } from "@/lib/account";
import { MAX_CONTEXT_CHARS, MAX_CONTEXT_MESSAGES, recentThatFit } from "@/lib/chat-limits";
import { fakeDb } from "@/test/fake-db";

describe("cópia dos dados", () => {
  it("traz todas as tabelas, inclusive além de mil linhas", async () => {
    const id = (i: number) => String(i).padStart(5, "0");
    const db = fakeDb({
      profiles: [{ id: "u1" }],
      transactions: Array.from({ length: 2300 }, (_, i) => ({ id: id(i) })),
      chat_messages: Array.from({ length: 1000 }, (_, i) => ({ id: id(i) })),
    });
    const all = (await exportAll(db as never, "a@x")) as unknown as Record<
      string,
      { id: string }[]
    >;
    expect(new Set(all["lancamentos"]!.map((t) => t.id)).size).toBe(2300);
    expect(all["conversas"]).toHaveLength(1000);
    expect(Object.keys(all)).toEqual(
      expect.arrayContaining(["perfil", "saldo_informado", "contas_e_entradas", "metas"]),
    );
  });

  it("monta a planilha no formato brasileiro e sem fórmulas escondidas", () => {
    const tx = { category: "Outros", occurred_on: "2026-12-01" } as const;
    const csv = transactionsCsv([
      { ...tx, type: "despesa", amount: 1234.5, description: '=SOMA(A1); "x"' },
      { ...tx, type: "receita", amount: 80, description: "Freela", occurred_on: "2026-12-02" },
    ]);
    expect(csv).toBe(
      "\uFEFFData;Tipo;Categoria;Descrição;Valor\r\n" +
        "02/12/2026;receita;Outros;Freela;80,00\r\n" +
        `01/12/2026;despesa;Outros;"'=SOMA(A1); ""x""";-1234,50\r\n`,
    );
  });
});

it("a conversa enviada à IA fica com as mensagens recentes que cabem", () => {
  const big = "x".repeat(MAX_CONTEXT_CHARS / 2 - 100);
  expect(recentThatFit(["a".repeat(500), big, big, "b"])).toEqual([big, big, "b"]);
  expect(recentThatFit([big, big, big])).toEqual([big, big]);
  expect(recentThatFit(Array.from({ length: 60 }, (_, i) => i))).toHaveLength(MAX_CONTEXT_MESSAGES);
  expect(recentThatFit(["x".repeat(MAX_CONTEXT_CHARS * 2)])).toHaveLength(1);
});
