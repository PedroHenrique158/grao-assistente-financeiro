import { cn } from "@/lib/utils";

// Desenho em pixels: cada unidade do viewBox é um pixel do logo.
const WALLET =
  "M2 0h13v1h-13zM1 1h15v1h-15zM0 2h17v1h-17zM0 3h2v1h-2zM4 3h13v1h-13zM0 4h3v1h-3zM5 4h6v1h-6zM0 5h4v1h-4zM6 5h4v1h-4zM0 6h3v1h-3zM5 6h5v1h-5zM0 7h2v1h-2zM4 7h2v1h-2zM9 7h2v1h-2zM0 8h17v1h-17zM0 9h17v1h-17zM1 10h15v1h-15zM2 11h13v1h-13zM3 12h4v1h-4zM3 13h3v1h-3zM3 14h1v1h-1z";
const LETTERS =
  "M1 3h4v1h-4zM0 4h1v1h-1zM4 4h1v1h-1zM0 5h1v1h-1zM4 5h1v1h-1zM1 6h4v1h-4zM4 7h1v1h-1zM1 8h3v1h-3zM6 3h1v1h-1zM8 3h2v1h-2zM6 4h2v1h-2zM6 5h1v1h-1zM6 6h1v1h-1zM12 3h4v1h-4zM11 4h1v1h-1zM15 4h1v1h-1zM11 5h1v1h-1zM15 5h1v1h-1zM12 6h4v1h-4zM18 3h3v1h-3zM17 4h1v1h-1zM21 4h1v1h-1zM17 5h1v1h-1zM21 5h1v1h-1zM18 6h3v1h-3z";
const TILDE_AND_CURSOR = "M12 0h2v1h-2zM15 0h1v1h-1zM11 1h1v1h-1zM13 1h2v1h-2zM23 6h4v1h-4z";

/** Carteira que também é um balão de conversa. O rosto é o prompt de comando: >_ */
export function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 17 15"
      className={cn("mark w-[34px] shrink-0", className)}
      shapeRendering="crispEdges"
      aria-hidden
    >
      <path d={WALLET} className="fill-primary" />
      <path d="M12 5h2v2h-2z" className="fill-chart-2" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-3">
      <Mark />
      <svg
        viewBox="0 0 27 9"
        className="mark w-[81px] shrink-0"
        shapeRendering="crispEdges"
        aria-hidden
      >
        <path d={LETTERS} fill="currentColor" />
        <path d={TILDE_AND_CURSOR} className="fill-chart-2" />
      </svg>
      <span className="sr-only">Grão</span>
    </span>
  );
}

export function AgentAvatar() {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full border" aria-hidden>
      <Mark className="w-[25.5px]" />
    </span>
  );
}
