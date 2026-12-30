import { expect, it } from "vitest";
import { averagePerDay, CASE, graoPerDay, leftOnRentDay } from "@/lib/case-example";

it("o exemplo do estudo de caso se sustenta", () => {
  expect(averagePerDay).toBe(50);
  // Pela média, o dinheiro não chega para o aluguel.
  expect(leftOnRentDay).toBeLessThan(CASE.rent);
  // Pelo Grão, chega ao aluguel e ao dia em que o cliente paga.
  expect(CASE.balance - CASE.rent - graoPerDay * (CASE.incomeDay - 1)).toBeGreaterThanOrEqual(0);
  expect(graoPerDay).toBeGreaterThan(15);
});
