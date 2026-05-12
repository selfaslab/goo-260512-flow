"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RiskGauge } from "./risk-gauge";

export type FlowChartRow = {
  label: string;
  foreign: number;
  inst: number;
};

type AnalysisDashboardProps = {
  stockLabel: string;
  demoNote: string | null;
  /** 리포트 페이지 새로고침 시 KIS 재조회가 예외로 실패한 경우 */
  kisReloadError?: string | null;
  /** API는 통과했으나 수급 필드·시계열이 비어 있는 경우 */
  kisDataLooksEmpty?: boolean;
  gpt: { score: number; opinion: string };
  gemini: { score: number; opinion: string };
  chartData: FlowChartRow[];
};

export function AnalysisDashboard({
  stockLabel,
  demoNote,
  kisReloadError = null,
  kisDataLooksEmpty = false,
  gpt,
  gemini,
  chartData,
}: AnalysisDashboardProps) {
  return (
    <div className="w-full max-w-6xl mx-auto space-y-4">
      {demoNote ? (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          {demoNote}
        </p>
      ) : null}
      {kisReloadError ? (
        <p className="rounded-xl border border-rose-500/45 bg-rose-950/50 px-4 py-3 text-sm text-rose-100 whitespace-pre-wrap">
          <span className="font-medium text-rose-50">차트·수급 재조회 실패</span>
          {"\n"}
          {kisReloadError}
          {
            "\n\n실전/모의 전환 후에는 `.env.local`의 KIS_URL·키가 짝이 맞는지 확인하고 개발 서버를 재시작한 뒤, 홈에서 같은 종목으로 새 분석을 실행하면 저장된 AI 의견도 최신 수급 기준으로 다시 생성됩니다."
          }
        </p>
      ) : null}
      {!kisReloadError && kisDataLooksEmpty ? (
        <p className="rounded-xl border border-slate-500/40 bg-slate-900/80 px-4 py-3 text-sm text-slate-200">
          한국투자 API는 응답했지만 공매도·외인/기관 수치가 비어 있습니다. 장외·휴장 직후이거나 TR 필드가 바뀐 경우일 수 있습니다. 원인 확인은 `.env.local`에{" "}
          <code className="text-cyan-200/90">KIS_DEBUG_FIELDS=1</code> 설정 후 같은 종목으로{" "}
          <strong className="text-white">새 분석</strong>을 한 번 더 실행해 보세요.
        </p>
      ) : null}
      <p className="text-center text-sm text-white/60">{stockLabel}</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="p-6 rounded-2xl bg-slate-900 border border-blue-500/30 shadow-lg shadow-blue-500/10 flex flex-col gap-4">
          <h2 className="text-xl font-bold text-blue-400 mb-1 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-500" aria-hidden />
            GPT-4o 정량 분석
          </h2>
          <RiskGauge score={gpt.score} variant="blue" />
          <p className="text-sm text-white/85 leading-relaxed grow whitespace-pre-wrap">
            {gpt.opinion}
          </p>
          <ChartBlock title="외인·기관 순매수 추이" data={chartData} />
        </section>

        <section className="p-6 rounded-2xl bg-slate-900 border border-purple-500/30 shadow-lg shadow-purple-500/10 flex flex-col gap-4">
          <h2 className="text-xl font-bold text-purple-400 mb-1 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-purple-500" aria-hidden />
            Gemini 1.5 Pro 패턴 분석
          </h2>
          <RiskGauge score={gemini.score} variant="purple" />
          <p className="text-sm text-white/85 leading-relaxed grow whitespace-pre-wrap">
            {gemini.opinion}
          </p>
          <ChartBlock title="외인·기관 순매수 추이" data={chartData} />
        </section>
      </div>
    </div>
  );
}

function ChartBlock({
  title,
  data,
}: {
  title: string;
  data: FlowChartRow[];
}) {
  return (
    <div className="mt-auto pt-2 border-t border-white/10">
      <h3 className="text-xs font-medium text-white/50 mb-2">{title}</h3>
      <div className="h-[200px] w-full">
        {data.length === 0 ? (
          <p className="text-xs text-white/40 py-8 text-center">
            차트용 일별 수급 데이터가 없습니다.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} width={48} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  border: "1px solid rgba(148,163,184,0.35)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="foreign" name="외인 순매수" fill="#60a5fa" radius={[4, 4, 0, 0]} />
              <Bar dataKey="inst" name="기관 순매수" fill="#c084fc" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
