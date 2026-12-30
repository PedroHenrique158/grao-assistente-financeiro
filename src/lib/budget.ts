import { previousMonthKey, todayBR, type Transaction } from "@/lib/finance";

// Regra do "disponível por dia". Tudo em centavos inteiros e datas AAAA-MM-DD no fuso de Brasília.

export type PlannedKind = "conta" | "renda";
export type PlannedItem = {
  id: string;
  kind: PlannedKind;
  name: string;
  amount: number;
  due_day: number;
  /** null: todo mês. Senão, o primeiro dia do único mês em que vale. */
  month: string | null;
  created_at: string;
};
export type BudgetTx = Transaction & {
  created_at: string;
  planned_item_id: string | null;
  planned_month: string | null;
};
export type BudgetData = {
  base: { balance: number; set_at: string };
  items: PlannedItem[];
  txs: BudgetTx[];
};
/** Uma conta ou entrada num mês específico. */
export type Occurrence = {
  item: PlannedItem;
  month: string;
  due: string;
  cents: number;
  status: "pendente" | "atrasada" | "resolvida";
};

const cents = (n: number) => Math.round(n * 100);
const pad = (n: number) => String(n).padStart(2, "0");
const lastDayOf = (key: string) =>
  new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0)).getUTCDate();
const dueDate = (key: string, day: number) => `${key}-${pad(Math.min(day, lastDayOf(key)))}`;
export const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const nextMonthKey = (key: string) => addDays(`${key}-${lastDayOf(key)}`, 1).slice(0, 7);

/** Mês de algo que acontece uma vez só: este, ou o próximo se o dia já passou. */
export function monthForDay(day: number, today: string) {
  const key = today.slice(0, 7);
  return `${dueDate(key, day) >= today ? key : nextMonthKey(key)}-01`;
}

function occurrencesIn(key: string, data: Pick<BudgetData, "items" | "txs">, today: string) {
  const month = `${key}-01`;
  const out: Occurrence[] = [];
  for (const item of data.items) {
    const due = dueDate(key, item.due_day);
    if (item.month && item.month !== month) continue;
    // O que venceu antes de ser cadastrado já estava resolvido quando a pessoa informou o saldo.
    if (due < todayBR(new Date(item.created_at))) continue;
    const done = data.txs.find((t) => t.planned_item_id === item.id && t.planned_month === month);
    const status = done ? "resolvida" : due < today ? "atrasada" : "pendente";
    out.push({ item, month, due, cents: cents(done?.amount ?? item.amount), status });
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

export function computeBudget(data: BudgetData, today: string) {
  const { base, txs } = data;
  const key = today.slice(0, 7);
  const lastDay = `${key}-${lastDayOf(key)}`;
  const daysLeft = Number(lastDay.slice(8)) - Number(today.slice(8)) + 1;

  const baseDay = todayBR(new Date(base.set_at));
  const baseTime = Date.parse(base.set_at);
  let balance = cents(base.balance);
  for (const t of txs) {
    const after =
      t.occurred_on > baseDay || (t.occurred_on === baseDay && Date.parse(t.created_at) > baseTime);
    if (!after) continue;
    // Gasto marcado para depois já fica separado; entrada futura só conta quando chegar.
    if (t.type === "receita" && t.occurred_on > today) continue;
    balance += t.type === "receita" ? cents(t.amount) : -cents(t.amount);
  }

  const occurrences = [
    // Do mês passado, só o que ficou em aberto.
    ...occurrencesIn(previousMonthKey(key), data, today).filter((o) => o.status !== "resolvida"),
    ...occurrencesIn(key, data, today),
  ];
  const open = occurrences.filter((o) => o.status !== "resolvida");
  const bills = open.filter((o) => o.item.kind === "conta");
  // Entrada atrasada não conta até cair de verdade.
  const incomes = open.filter((o) => o.item.kind === "renda" && o.status === "pendente");
  const sum = (list: Occurrence[]) => list.reduce((s, o) => s + o.cents, 0);

  // Maior gasto diário constante que não deixa o saldo negativo em nenhum dia até o fim do mês.
  // Assim uma entrada do dia 28 não libera gasto no dia 12.
  let rate = Infinity;
  let until = lastDay;
  let shortCents = 0;
  let shortOn: string | null = null;
  for (let n = 1; n <= daysLeft; n++) {
    const day = addDays(today, n - 1);
    const cash =
      balance - sum(bills.filter((b) => b.due <= day)) + sum(incomes.filter((i) => i.due <= day));
    if (cash < 0 && -cash > shortCents) {
      shortCents = -cash;
      shortOn = day;
    }
    if (cash / n <= rate) {
      rate = cash / n;
      until = day;
    }
  }

  const nextIncome = until < lastDay ? (incomes.find((i) => i.due > until) ?? null) : null;
  // Perto da virada, avisa o que vence logo no começo do mês que vem.
  const early = occurrencesIn(nextMonthKey(key), data, today).filter(
    (o) => o.item.kind === "conta" && o.status !== "resolvida" && Number(o.due.slice(8)) <= 10,
  );

  return {
    today,
    until,
    daysLeft,
    balanceCents: balance,
    billsCents: sum(bills),
    incomeCents: sum(incomes),
    /** O que fica livre no fim do mês se nada mais for gasto. */
    freeCents: balance - sum(bills) + sum(incomes),
    perDayCents: Math.max(0, Math.floor(rate)),
    shortCents,
    shortOn,
    nextIncome,
    nextMonthBillsCents: daysLeft <= 10 ? sum(early) : 0,
    spentTodayCents: spentOn(txs, today),
    occurrences,
  };
}
export type BudgetView = ReturnType<typeof computeBudget>;

/** Gasto do dia a dia: contas fixas ficam de fora, porque já têm o próprio espaço. */
function spentOn(txs: BudgetTx[], day: string) {
  return txs
    .filter((t) => t.type === "despesa" && t.occurred_on === day && !t.planned_month)
    .reduce((s, t) => s + cents(t.amount), 0);
}

export type WeekDay = {
  key: string;
  label: string;
  today: boolean;
  /** null de hoje em diante. */
  spentCents: number | null;
  /** Dia do mês que vem: o valor por dia de agora não vale para ele. */
  beyond?: boolean;
};

/** Segunda a domingo. */
export function weekOf(txs: BudgetTx[], today: string): WeekDay[] {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  return ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((label, i) => {
    const key = addDays(today, i - weekday);
    return {
      key,
      label,
      today: key === today,
      spentCents: key < today ? spentOn(txs, key) : null,
      beyond: key.slice(0, 7) > today.slice(0, 7),
    };
  });
}

/** Lançamento já anotado que parece ser este pagamento, para não registrar duas vezes. */
export function findMatch(o: Occurrence, txs: BudgetTx[]) {
  const type = o.item.kind === "conta" ? "despesa" : "receita";
  return txs.find(
    (t) =>
      !t.planned_item_id &&
      t.type === type &&
      cents(t.amount) === o.cents &&
      t.occurred_on >= addDays(o.due, -10),
  );
}
