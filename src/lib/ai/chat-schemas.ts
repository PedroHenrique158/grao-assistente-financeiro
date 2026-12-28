import { z } from "zod/v4";

import { CATEGORIES } from "@/lib/finance";

const categorySchema = z.enum(CATEGORIES);
const amountSchema = z.number().finite().positive().max(9_999_999_999.99);
const dateSchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Data inválida. Use o formato AAAA-MM-DD.");
const descriptionSchema = z.string().trim().min(1).max(120);

export const registerTransactionSchema = z.object({
  tipo: z.enum(["receita", "despesa"]),
  valor: amountSchema,
  categoria: categorySchema,
  descricao: descriptionSchema,
  data: dateSchema.nullable(),
});

export const updateTransactionSchema = z.object({
  tipo: z.enum(["receita", "despesa"]).nullable(),
  valor: amountSchema.nullable(),
  categoria: categorySchema.nullable(),
  descricao: descriptionSchema.nullable(),
  data: dateSchema.nullable(),
});

export const transactionConfirmationSchema = z
  .object({
    pendingId: z.uuid(),
    action: z.enum(["confirm", "cancel"]),
  })
  .strict();
