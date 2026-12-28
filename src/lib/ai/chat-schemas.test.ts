import { describe, expect, it } from "vitest";

import {
  registerTransactionSchema,
  transactionConfirmationSchema,
  updateTransactionSchema,
} from "./chat-schemas";

const validTransaction = {
  tipo: "despesa",
  valor: 45.9,
  categoria: "Alimentação",
  descricao: "Almoço",
  data: "2026-10-05",
};

describe("chat transaction schemas", () => {
  it("accepts a valid transaction and trims its description", () => {
    expect(
      registerTransactionSchema.parse({ ...validTransaction, descricao: "  Almoço  " }),
    ).toEqual({
      ...validTransaction,
      descricao: "Almoço",
    });
  });

  it("accepts the database amount limit and a real leap day", () => {
    expect(
      registerTransactionSchema.safeParse({
        ...validTransaction,
        valor: 9_999_999_999.99,
        data: "2024-02-29",
      }).success,
    ).toBe(true);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, 10_000_000_000])(
    "rejects invalid transaction amounts: %s",
    (valor) => {
      expect(registerTransactionSchema.safeParse({ ...validTransaction, valor }).success).toBe(
        false,
      );
    },
  );

  it("rejects unapproved transaction types and categories", () => {
    expect(
      registerTransactionSchema.safeParse({ ...validTransaction, tipo: "transferência" }).success,
    ).toBe(false);
    expect(
      registerTransactionSchema.safeParse({ ...validTransaction, categoria: "Investimentos" })
        .success,
    ).toBe(false);
  });

  it.each(["2026-02-29", "2026-13-01", "2026-10-5", "0000-01-01"])(
    "rejects invalid transaction dates: %s",
    (data) => {
      expect(registerTransactionSchema.safeParse({ ...validTransaction, data }).success).toBe(
        false,
      );
    },
  );

  it("rejects empty or overlong descriptions", () => {
    expect(
      registerTransactionSchema.safeParse({ ...validTransaction, descricao: "   " }).success,
    ).toBe(false);
    expect(
      registerTransactionSchema.safeParse({ ...validTransaction, descricao: "a".repeat(121) })
        .success,
    ).toBe(false);
  });

  it("allows nullable fields in a partial transaction update but validates provided values", () => {
    expect(
      updateTransactionSchema.safeParse({
        tipo: null,
        valor: null,
        categoria: null,
        descricao: null,
        data: null,
      }).success,
    ).toBe(true);
    expect(
      updateTransactionSchema.safeParse({
        tipo: null,
        valor: -5,
        categoria: null,
        descricao: null,
        data: null,
      }).success,
    ).toBe(false);
  });

  it("accepts only a valid pending transaction ID and an explicit action", () => {
    expect(
      transactionConfirmationSchema.safeParse({
        pendingId: "8a8ca927-36e5-4bab-9f8b-c0eeafc7c065",
        action: "confirm",
      }).success,
    ).toBe(true);
    expect(
      transactionConfirmationSchema.safeParse({
        pendingId: "not-a-uuid",
        action: "confirm",
      }).success,
    ).toBe(false);
    expect(
      transactionConfirmationSchema.safeParse({
        pendingId: "8a8ca927-36e5-4bab-9f8b-c0eeafc7c065",
        action: "delete",
      }).success,
    ).toBe(false);
    expect(
      transactionConfirmationSchema.safeParse({
        pendingId: "8a8ca927-36e5-4bab-9f8b-c0eeafc7c065",
        action: "confirm",
        user_id: "another-user",
      }).success,
    ).toBe(false);
  });
});
