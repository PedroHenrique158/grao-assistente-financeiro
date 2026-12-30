import { computeBudget, type PlannedItem } from "@/lib/budget";

const START = "2027-06-01";
const at = `${START}T12:00:00Z`;
const item = (kind: PlannedItem["kind"], name: string, amount: number, due_day: number) => ({
  id: name,
  kind,
  name,
  amount,
  due_day,
  month: null,
  created_at: at,
});

/** Um mês de 30 dias: R$ 900 em mãos, aluguel de R$ 600 no dia 10 e R$ 1.200 de um cliente no dia 20. */
export const CASE = { balance: 900, rent: 600, rentDay: 10, income: 1200, incomeDay: 20, days: 30 };

/** Dividir o mês inteiro pelo número de dias, como a maioria das planilhas faz. */
export const averagePerDay = (CASE.balance - CASE.rent + CASE.income) / CASE.days;

/** Quanto sobra no dia do aluguel para quem segue a média. */
export const leftOnRentDay = CASE.balance - averagePerDay * CASE.rentDay;

/** O valor que o app mostraria, pela mesma conta da tela Hoje. */
export const graoPerDay =
  computeBudget(
    {
      base: { balance: CASE.balance, set_at: at },
      items: [
        item("conta", "Aluguel", CASE.rent, CASE.rentDay),
        item("renda", "Cliente", CASE.income, CASE.incomeDay),
      ],
      txs: [],
    },
    START,
  ).perDayCents / 100;
