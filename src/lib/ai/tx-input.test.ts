import { describe, expect, it } from "vitest";

import { cleanDescription, isUsableDate, MAX_DESCRIPTION } from "./tx-input";

const usable = (date: string) => isUsableDate(date, "2026-12-30");

describe("dados lidos pela IA", () => {
  it.each(["2026-12-30", "2026-12-29", "2025-12-29", "2027-01-30"])("aceita %s", (date) => {
    expect(usable(date)).toBe(true);
  });
  it.each([
    "29/12/2026",
    "2026-12-5",
    "ontem",
    "2026-02-30",
    "2026-13-01",
    "2025-12-28",
    "2027-01-31",
    "2062-12-30",
    "0000-01-01",
  ])("recusa %s", (date) => {
    expect(usable(date)).toBe(false);
  });
  it("aceita 29 de fevereiro só em ano bissexto", () => {
    expect(isUsableDate("2028-02-29", "2028-03-01")).toBe(true);
    expect(isUsableDate("2027-02-29", "2027-03-01")).toBe(false);
  });
  it("limita a descrição e não deixa vazia", () => {
    expect(cleanDescription("  Almoço  ", "Outros")).toBe("Almoço");
    expect(cleanDescription("   ", "Lazer")).toBe("Lazer");
    expect(cleanDescription("a".repeat(500), "Lazer")).toHaveLength(MAX_DESCRIPTION);
  });
});
