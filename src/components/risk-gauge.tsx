type RiskGaugeProps = {
  score: number;
  variant: "blue" | "purple";
};

export function RiskGauge({ score, variant }: RiskGaugeProps) {
  const pct = Math.min(100, Math.max(0, Math.round(score)));
  const r = 46;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  const stroke =
    variant === "blue"
      ? "stroke-blue-400"
      : "stroke-purple-400";

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={112} height={112} viewBox="0 0 112 112" aria-hidden>
        <circle
          cx={56}
          cy={56}
          r={r}
          fill="none"
          className="stroke-white/10"
          strokeWidth={9}
        />
        <circle
          cx={56}
          cy={56}
          r={r}
          fill="none"
          className={stroke}
          strokeWidth={9}
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 56 56)"
        />
        <text
          x={56}
          y={60}
          textAnchor="middle"
          className="fill-white text-xl font-bold"
        >
          {pct}
        </text>
      </svg>
      <span className="text-[10px] uppercase tracking-widest text-white/50">
        Risk 0–100
      </span>
    </div>
  );
}
