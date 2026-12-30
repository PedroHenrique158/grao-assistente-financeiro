import { describe, expect, it } from "vitest";
import {
  computeBudget,
  findMatch,
  monthForDay,
  weekOf,
  type BudgetTx,
  type PlannedItem,
} from "./budget";

const TODAY = "2026-12-12";
const SET = "2026-12-12T12:00:00Z";
const LATER = "2026-12-12T13:00:00Z";
let n = 0;
const item = (p: Partial<PlannedItem>): PlannedItem => ({
  id: `i${++n}`,
  kind: "conta",
  name: "Conta",
  amount: 100,
  due_day: 20,
  month: null,
  created_at: "2026-11-01T12:00:00Z",
  ...p,
});
const tx = (p: Partial<BudgetTx>): BudgetTx => ({
  id: `t${++n}`,
  type: "despesa",
  amount: 10,
  category: "Outros",
  description: "",
  occurred_on: TODAY,
  created_at: LATER,
  planned_item_id: null,
  planned_month: null,
  ...p,
});
const run = (
  balance: number,
  items: PlannedItem[] = [],
  txs: BudgetTx[] = [],
  today = TODAY,
  set_at = SET,
) => computeBudget({ base: { balance, set_at }, items, txs }, today);
/** Contas cadastradas no próprio dia 12, para o mês passado não interferir. */
const fresh = (p: Partial<PlannedItem>) => item({ created_at: SET, ...p });

describe("disponível por dia", () => {
  it("divide o saldo pelos dias que faltam, contando hoje, e arredonda para baixo", () => {
    const b = run(1178);
    expect(b.daysLeft).toBe(20);
    expect(b.perDayCents).toBe(5890);
    expect(run(100, [], [], "2026-12-29").perDayCents).toBe(3333);
  });

  it("separa as contas que ainda vão vencer", () => {
    expect(run(1178, [fresh({ amount: 178 })]).perDayCents).toBe(5000);
  });

  it("entrada futura não libera gasto antes de cair", () => {
    const b = run(160, [fresh({ kind: "renda", name: "Freela", amount: 1000, due_day: 28 })]);
    // 160 em 16 dias (12 a 27), e não 1.160 em 20.
    expect(b.perDayCents).toBe(1000);
    expect(b.until).toBe("2026-12-27");
    expect(b.nextIncome?.item.name).toBe("Freela");
    expect(b.freeCents).toBe(116_000);
  });

  it("entrada pequena no fim do mês conta normalmente", () => {
    const b = run(1900, [fresh({ kind: "renda", amount: 100, due_day: 31 })]);
    expect(b.perDayCents).toBe(10_000);
    expect(b.until).toBe("2026-12-31");
  });

  it("mostra quanto falta e quando, sem prometer nada", () => {
    const b = run(100, [
      fresh({ amount: 300, due_day: 15 }),
      fresh({ kind: "renda", amount: 900, due_day: 20 }),
    ]);
    expect(b).toMatchObject({ perDayCents: 0, shortCents: 20_000, shortOn: "2026-12-15" });
  });

  it("entrada atrasada sai da conta", () => {
    const late = run(200, [item({ kind: "renda", amount: 500, due_day: 10, month: "2026-12-01" })]);
    expect(late.perDayCents).toBe(1000);
    expect(late.occurrences[0]!.status).toBe("atrasada");
  });

  it("conta paga não desconta duas vezes", () => {
    const rent = fresh({ amount: 800 });
    const before = run(1800, [rent]);
    const paid = tx({ amount: 800, planned_item_id: rent.id, planned_month: "2026-12-01" });
    const after = run(1800, [rent], [paid]);
    expect(after.perDayCents).toBe(before.perDayCents);
    expect(after.billsCents).toBe(0);
    expect(after.spentTodayCents).toBe(0);
  });

  it("conta do mês passado em aberto continua reservada", () => {
    const b = run(500, [item({ amount: 100, due_day: 28 })], [], "2026-12-01");
    expect(b.occurrences.map((o) => [o.due, o.status])).toEqual([
      ["2026-11-28", "atrasada"],
      ["2026-12-28", "pendente"],
    ]);
    expect(b.billsCents).toBe(20_000);
  });

  it("o que venceu antes do cadastro não entra", () => {
    expect(run(1000, [fresh({ due_day: 5 })]).billsCents).toBe(0);
  });

  it("só soma o que aconteceu depois do saldo informado", () => {
    const b = run(
      1000,
      [],
      [
        tx({ amount: 1, occurred_on: "2026-12-11" }),
        tx({ amount: 2, created_at: "2026-12-12T11:00:00Z" }),
        tx({ amount: 30 }),
        tx({ type: "receita", amount: 500, occurred_on: "2026-12-20" }),
      ],
    );
    expect(b.balanceCents).toBe(97_000);
  });

  it("o saldo atravessa a virada do mês, inclusive de noite no Brasil", () => {
    // 31/12 às 23h em Brasília já é janeiro em UTC.
    const b = run(310, [], [], "2027-01-01", "2027-01-01T02:00:00Z");
    expect(b).toMatchObject({ daysLeft: 31, perDayCents: 1000 });
  });

  it("dia 31 vira o último dia em mês curto", () => {
    const b = run(1000, [item({ due_day: 31 })], [], "2027-02-10");
    expect(b.occurrences.map((o) => o.due)).toEqual(["2027-01-31", "2027-02-28"]);
  });

  it("perto da virada avisa das contas do começo do mês seguinte", () => {
    const rent = fresh({ amount: 800, due_day: 5 });
    expect(run(1000, [rent]).nextMonthBillsCents).toBe(0);
    expect(run(1000, [rent], [], "2026-12-28").nextMonthBillsCents).toBe(80_000);
  });

  it("centavos não se perdem", () => {
    expect(run(0.3, [], [tx({ amount: 0.1 }), tx({ amount: 0.2 })]).balanceCents).toBe(0);
  });
});

it("mês de algo que acontece uma vez", () => {
  expect(monthForDay(12, TODAY)).toBe("2026-12-01");
  expect(monthForDay(5, TODAY)).toBe("2027-01-01");
});

it("semana de segunda a domingo, sem as contas fixas e com o mês seguinte à parte", () => {
  const week = weekOf(
    [
      tx({ occurred_on: "2026-12-29", amount: 40 }),
      tx({
        occurred_on: "2026-12-29",
        amount: 800,
        planned_item_id: "x",
        planned_month: "2026-12-01",
      }),
    ],
    "2026-12-30",
  );
  expect(week.map((d) => [d.label, d.spentCents, d.beyond])).toEqual([
    ["Seg", 0, false],
    ["Ter", 4000, false],
    ["Qua", null, false],
    ["Qui", null, false],
    ["Sex", null, true],
    ["Sáb", null, true],
    ["Dom", null, true],
  ]);
});

it("acha o pagamento que já foi anotado", () => {
  const rent = fresh({ amount: 800, due_day: 15 });
  const o = run(1000, [rent]).occurrences[0]!;
  const paid = tx({ amount: 800 });
  expect(findMatch(o, [tx({ amount: 80 }), paid])).toBe(paid);
  expect(findMatch(o, [tx({ amount: 800, occurred_on: "2026-11-15" })])).toBeUndefined();
});
