import type { CSSProperties } from "react";

import type { WeekDay } from "@/lib/budget";

const reais = (cents: number) => Math.floor(cents / 100).toLocaleString("pt-BR");

/**
 * Barras cheias: o que foi gasto. Vazadas: quanto ainda dá pra gastar em cada dia.
 * `wasCents` marca com um traço onde o valor por dia estava antes.
 * `grow` faz as barras subirem ao abrir a tela.
 */
export function WeekBars({
  days,
  perDayCents,
  wasCents,
  compact = false,
  grow = false,
}: {
  days: WeekDay[];
  perDayCents: number;
  wasCents?: number;
  compact?: boolean;
  grow?: boolean;
}) {
  const shown = compact ? days.filter((d) => d.spentCents === null) : days;
  const step = 42;
  const w = shown.length * step;
  const h = compact ? 104 : 220;
  const floor = h - 26;
  const room = floor - 24;
  const peak = Math.max(1, perDayCents, wasCents ?? 0, ...days.map((d) => d.spentCents ?? 0));
  const tall = (cents: number) => (cents > 0 ? Math.max(26, (cents / peak) * room) : 4);
  const mark = wasCents !== undefined && Math.abs(perDayCents - wasCents) > 40;
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={`week${compact ? " compact" : ""}${grow ? " grow" : ""}`}
      aria-hidden
    >
      {shown.map((d, i) => {
        const ahead = d.spentCents === null;
        if (d.beyond)
          return (
            <text key={d.key} x={i * step + step / 2} y={h - 6} textAnchor="middle">
              {d.label}
            </text>
          );
        const cents = d.spentCents ?? perDayCents;
        const x = i * step + step / 2;
        const top = floor - tall(cents);
        const was = ahead && mark ? floor - tall(wasCents) : null;
        return (
          <g key={d.key} style={{ "--i": i } as CSSProperties}>
            <rect
              className={ahead ? (d.today ? "today" : "open") : "full"}
              x={x - 12}
              y={top}
              width={24}
              height={floor - top}
              rx={Math.min(12, (floor - top) / 2)}
            />
            {was !== null && <path className="was" d={`M${x - 17} ${was}h34`} />}
            <text x={x} y={Math.min(top, was ?? top) - 8} textAnchor="middle" className="strong">
              {reais(cents)}
            </text>
            <text x={x} y={h - 6} textAnchor="middle" className={d.today ? "strong" : undefined}>
              {d.today ? "Hoje" : d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
