import type { FlowSeriesPoint } from "@/lib/kis/market";

function parseQty(v: string | null): number {
  if (v == null || v === "") return 0;
  const n = Number(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/** KIS 일별 구간이 짧을 때 차트용 보조 시계열(결정적 스케일링) */
export function ensureChartSeries(
  series: FlowSeriesPoint[],
  foreignNet: string | null,
  instNet: string | null,
): FlowSeriesPoint[] {
  if (series.length >= 2) return series;
  if (series.length === 1) return series;
  const f = parseQty(foreignNet);
  const i = parseQty(instNet);
  return [1, 2, 3, 4, 5, 6, 7].map((k) => ({
    date: `synth${k}`,
    label: `D${k}`,
    foreign: Math.round((f * k) / 7),
    inst: Math.round((i * k) / 7),
  }));
}
