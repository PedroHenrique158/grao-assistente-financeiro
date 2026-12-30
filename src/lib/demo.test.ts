import { describe, expect, it } from "vitest";
import { demoBudget, demoHistory, demoPace, demoWeek, parseCentsBR, parseEntry } from "./demo";

describe("parseCentsBR", () => {
  it.each([
    ["190", 19_000],
    ["45,90", 4_590],
    ["45,9", 4_590],
    ["1.500", 150_000],
    ["1.234,56", 123_456],
    ["12.50", 1_250],
    ["R$ 80", 8_000],
    ["1,2 mil", 120_000],
  ])("%s", (raw, cents) => expect(parseCentsBR(raw)).toBe(cents));

  it.each(["", "abc", "0", "1.2.3", "-5", "99999999999"])("recusa %j", (raw) =>
    expect(parseCentsBR(raw)).toBeNull(),
  );
});

describe("parseEntry", () => {
  it.each([
    ["troquei o pneu, 190", "gasto", 19_000],
    ["mercado 132,90", "gasto", 13_290],
    ["caiu 1,2 mil do freela", "entrada", 120_000],
    ["o cliente pagou R$ 800", "entrada", 80_000],
    ["cliente atrasou 380", "atraso", 38_000],
    ["o freela não caiu, 500", "atraso", 50_000],
    ["paguei o freela 300", "gasto", 30_000],
    ["2 pizzas por 80 reais", "gasto", 8_000],
    ["almoço dia 30, 25", "gasto", 2_500],
    ["gastei 45.", "gasto", 4_500],
  ])("%s", (text, kind, cents) => expect(parseEntry(text)).toMatchObject({ kind, cents }));

  it("pede o valor quando ele não aparece", () => expect(parseEntry("fui no mercado")).toBeNull());
});

describe("demoBudget", () => {
  it("começa em R$ 62 por dia", () => {
    expect(demoBudget([])).toEqual({ daysLeft: 19, leftCents: 117_800, perDayCents: 6_200 });
  });
  it("um pneu de R$ 190 derruba para R$ 52", () => {
    expect(demoBudget([{ kind: "gasto", cents: 19_000 }]).perDayCents).toBe(5_200);
  });
  it("nunca mostra valor por dia negativo", () => {
    const b = demoBudget([{ kind: "gasto", cents: 200_000 }]);
    expect(b.perDayCents).toBe(0);
    expect(b.leftCents).toBe(-82_200);
  });
});

describe("linha do mês", () => {
  it("o histórico termina no saldo de hoje", () => {
    const h = demoHistory();
    expect(h).toHaveLength(12);
    expect(h[0]).toBe(186_000);
    expect(h.at(-1)).toBe(demoBudget([]).leftCents);
  });
  it("sem imprevisto, o ritmo de R$ 62 fecha o mês no zero", () => {
    expect(demoPace(117_800, 6_200)).toEqual({ runsOutOn: null, spareCents: 0 });
  });
  it("depois do pneu, o mesmo ritmo acaba no dia 27", () => {
    expect(demoPace(98_800, 6_200)).toEqual({ runsOutOn: 27, spareCents: 0 });
  });
  it("com o freela, sobra o valor dele no fim", () => {
    expect(demoPace(174_800, 6_200)).toEqual({ runsOutOn: null, spareCents: 57_000 });
  });
  it("sem saldo, acaba hoje", () => {
    expect(demoPace(-5_000, 6_200).runsOutOn).toBe(12);
  });
});

describe("semana", () => {
  it("vai de segunda a domingo, com gasto só nos dias encerrados", () => {
    const week = demoWeek();
    expect(week.map((d) => d.day)).toEqual([9, 10, 11, 12, 13, 14, 15]);
    expect(week.map((d) => d.spentCents)).toEqual([4_100, 8_400, 6_000, null, null, null, null]);
  });
});
