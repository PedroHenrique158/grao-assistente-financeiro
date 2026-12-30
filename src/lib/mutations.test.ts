import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { addToGoal, deleteTransaction, updateTransaction } from "./mutations";

type Db = Parameters<typeof deleteTransaction>[0];
const make = () => {
  const tables = {
    transactions: [{ id: "a", amount: 45 }],
    goals: [{ id: "m", saved_amount: 100.1 }],
  };
  return { tables, db: fakeDb(tables) as unknown as Db };
};

describe("alterações no banco", () => {
  it("só confirma quando uma linha mudou", async () => {
    const { db, tables } = make();
    expect((await updateTransaction(db, "nao-existe", { amount: 50 })).ok).toBe(false);
    expect((await deleteTransaction(db, "nao-existe")).ok).toBe(false);
    expect((await updateTransaction(db, "a", { amount: 50 })).ok).toBe(true);
    expect(tables.transactions[0]!.amount).toBe(50);
    expect((await deleteTransaction(db, "a")).ok).toBe(true);
    expect((await deleteTransaction(db, "a")).ok).toBe(false);
  });

  it("recusa valor inválido e alteração vazia", async () => {
    const { db, tables } = make();
    for (const amount of [0, -5, NaN])
      expect((await updateTransaction(db, "a", { amount })).ok).toBe(false);
    expect((await updateTransaction(db, "a", {})).ok).toBe(false);
    expect((await addToGoal(db, "m", -10)).ok).toBe(false);
    expect(tables.transactions[0]!.amount).toBe(45);
    expect(tables.goals[0]!.saved_amount).toBe(100.1);
  });

  it("não perde dinheiro quando dois depósitos na meta se cruzam", async () => {
    const { db, tables } = make();
    const results = await Promise.all([addToGoal(db, "m", 50), addToGoal(db, "m", 0.2)]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(tables.goals[0]!.saved_amount).toBe(150.3);
  });

  it("avisa quando a meta não existe", async () => {
    expect((await addToGoal(make().db, "x", 10)).ok).toBe(false);
  });
});
