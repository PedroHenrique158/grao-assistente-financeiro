import { cn } from "@/lib/utils";

/** O mês em uma linha: o que já foi gasto e, no ponto, hoje. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      className={cn("mark size-7 shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 6 9 9 13 15 22 20" />
      <circle cx="22" cy="20" r="3.5" className="fill-primary" stroke="none" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-xl font-medium tracking-tight">
      <Mark />
      Grão
    </span>
  );
}

export function AgentAvatar() {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full border" aria-hidden>
      <Mark className="size-6" />
    </span>
  );
}
