/** Um passado, muitos fins de mês possíveis. */
export function Futures({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className={`futures ${className}`}
      fill="none"
      stroke="currentColor"
      aria-hidden
    >
      <path d="M0 14 8 17 15 16 22 24 30 27 37 35 44 37 50 44" vectorEffect="non-scaling-stroke" />
      {Array.from({ length: 15 }, (_, i) => (
        <path
          key={i}
          d={`M50 44Q72 ${46 + i * 1.6} 100 ${10 + i * 6}`}
          opacity={i === 9 ? 1 : 0.38}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}
