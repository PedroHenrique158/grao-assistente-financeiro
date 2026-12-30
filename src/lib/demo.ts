/**
 * Regras da demo pública da landing. Roda só no navegador: sem login, sem banco e sem LLM.
 * Dinheiro sempre em centavos inteiros.
 */
export type DemoKind = "gasto" | "entrada" | "atraso";
export type DemoEntry = { text: string; kind: DemoKind; cents: number };

/** Mês fictício usado na demonstração. */
export const DEMO_MONTH = {
  today: 12,
  lastDay: 30,
  incomeCents: 320_000,
  billsCents: 134_000,
  /** Gasto de cada dia já encerrado (dias 1 a 11). */
  spentCents: [48, 70, 22, 110, 64, 35, 90, 58, 41, 84, 60].map((v) => v * 100),
} as const;

const MAX_CENTS = 100_000_000;

/** "1.234,56", "1.500", "45,90", "12.50" e "1,2 mil" para centavos. */
export function parseCentsBR(raw: string): number | null {
  const m = raw
    .trim()
    .toLowerCase()
    .match(/^(?:r\$\s*)?(\d[\d.]*)(?:,(\d{1,2}))?\s*(mil)?$/);
  if (!m) return null;
  let whole = m[1]!;
  let decimals = m[2] ?? "";
  if (whole.includes(".") && !/^\d{1,3}(\.\d{3})+$/.test(whole)) {
    // Ponto fora do padrão de milhar só faz sentido como separador decimal.
    const d = whole.match(/^(\d+)\.(\d{1,2})$/);
    if (!d || decimals) return null;
    whole = d[1]!;
    decimals = d[2]!;
  }
  const cents = Number(whole.replace(/\./g, "")) * 100 + Number(decimals.padEnd(2, "0"));
  const total = m[3] ? cents * 1000 : cents;
  return total > 0 && total <= MAX_CENTS ? total : null;
}

const LATE = /atras|cancel|n[ãa]o\s+(caiu|pagou|pagaram|entrou|recebi|veio)/;
const SPENT = /gastei|paguei|comprei|troquei/;
const EARNED =
  /recebi|caiu|entrou|ganhei|vendi|pagou|pagaram|freela|sal[áa]rio|reembols|cliente|di[áa]ria/;

/** Entende frases curtas. Devolve null quando não há um valor claro. */
export function parseEntry(input: string): DemoEntry | null {
  const text = input.trim().slice(0, 120);
  const low = text.toLowerCase().replace(/\bdia\s+\d{1,2}\b/g, " ");
  const found = [
    ...low.matchAll(/(r\$\s*)?(\d[\d.]*\d|\d)(,\d{1,2})?(\s*mil\b)?(\s*(?:reais|real|conto))?/g),
  ]
    .map((m) => ({
      cents: parseCentsBR(`${m[2]}${m[3] ?? ""}${m[4] ?? ""}`),
      marked: Boolean(m[1] || m[5]),
    }))
    .filter((v): v is { cents: number; marked: boolean } => v.cents !== null);
  if (!found.length) return null;
  const marked = found.filter((v) => v.marked);
  const cents = Math.max(...(marked.length ? marked : found).map((v) => v.cents));
  const kind: DemoKind = LATE.test(low)
    ? "atraso"
    : SPENT.test(low)
      ? "gasto"
      : EARNED.test(low)
        ? "entrada"
        : "gasto";
  return { text, kind, cents };
}

export const signedCents = (e: Pick<DemoEntry, "kind" | "cents">) =>
  e.kind === "entrada" ? e.cents : -e.cents;

/** Quanto sobra no mês e quanto isso dá por dia, contando hoje. */
export function demoBudget(entries: readonly Pick<DemoEntry, "kind" | "cents">[]) {
  const { today, lastDay, incomeCents, billsCents, spentCents } = DEMO_MONTH;
  const daysLeft = lastDay - today + 1;
  const start = incomeCents - billsCents - spentCents.reduce((a, b) => a + b, 0);
  const leftCents = entries.reduce((sum, e) => sum + signedCents(e), start);
  // Arredonda para baixo: nunca prometer mais do que existe.
  return { daysLeft, leftCents, perDayCents: Math.max(0, Math.floor(leftCents / daysLeft)) };
}

/** Saldo livre ao fim de cada dia já encerrado; a posição 0 é o começo do mês. */
export function demoHistory(): number[] {
  const { incomeCents, billsCents, spentCents } = DEMO_MONTH;
  const path = [incomeCents - billsCents];
  for (const spent of spentCents) path.push(path.at(-1)! - spent);
  return path;
}

/**
 * O que acontece se a pessoa mantiver o ritmo antigo de gasto:
 * o dia em que o dinheiro acaba ou, se ele durar o mês todo, quanto sobra no fim.
 */
export function demoPace(leftCents: number, paceCents: number) {
  const { today, lastDay } = DEMO_MONTH;
  const endCents = leftCents - paceCents * (lastDay - today + 1);
  const runsOutOn = endCents < 0 ? today + Math.floor(Math.max(0, leftCents) / paceCents) : null;
  return { runsOutOn, spareCents: Math.max(0, endCents) };
}

/** Semana de hoje no mês de exemplo, em que o dia 12 cai numa quinta. Dias futuros não têm gasto. */
export function demoWeek(): { label: string; day: number; spentCents: number | null }[] {
  const { today, spentCents } = DEMO_MONTH;
  const monday = today - 3;
  return ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((label, i) => ({
    label,
    day: monday + i,
    spentCents: spentCents[monday + i - 1] ?? null,
  }));
}
