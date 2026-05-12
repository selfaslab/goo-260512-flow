import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { aiReports, marketSignals, stocks } from "@/db/schema";
import { AnalysisDashboard } from "@/components/analysis-dashboard";
import { fetchKisMarketSnapshot } from "@/lib/kis/market";
import type { KisMarketSnapshot } from "@/lib/kis/market";
import { ensureChartSeries } from "@/lib/chart-series";

type PageProps = { params: Promise<{ id: string }> };

export default async function RunDetailPage({ params }: PageProps) {
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isFinite(id) || id < 1) {
    notFound();
  }

  let db;
  try {
    db = getDb();
  } catch {
    notFound();
  }

  const row = await db
    .select({
      signal: marketSignals,
      stock: stocks,
    })
    .from(marketSignals)
    .innerJoin(stocks, eq(marketSignals.stockId, stocks.id))
    .where(eq(marketSignals.id, id))
    .limit(1);

  if (!row[0]) {
    notFound();
  }

  const reports = await db
    .select()
    .from(aiReports)
    .where(eq(aiReports.signalId, id));

  const gptRow = reports.find((r) => r.modelName === "GPT-4o") ?? reports[0];
  const gemRow =
    reports.find((r) => r.modelName?.includes("Gemini")) ?? reports[1];

  if (!gptRow || !gemRow) {
    notFound();
  }

  let snap: KisMarketSnapshot;
  let kisReloadError: string | null = null;
  try {
    snap = await fetchKisMarketSnapshot(row[0].stock.code);
  } catch (e) {
    kisReloadError =
      e instanceof Error ? e.message : "한국투자 수급 API 재조회에 실패했습니다.";
    snap = {
      stockCode: row[0].stock.code,
      tradeDateYmd: null,
      shortRatioPercent: null,
      foreignNetBuy: null,
      instNetBuy: null,
      flowSeries: [],
    };
  }

  const chartRows = ensureChartSeries(
    snap.flowSeries,
    snap.foreignNetBuy,
    snap.instNetBuy,
  ).map((p) => ({
    label: p.label,
    foreign: p.foreign,
    inst: p.inst,
  }));

  const demoNote = row[0].signal.analysisDemoNote ?? null;
  const kisDataLooksEmpty =
    kisReloadError == null &&
    snap.flowSeries.length < 2 &&
    snap.foreignNetBuy == null &&
    snap.instNetBuy == null &&
    snap.shortRatioPercent == null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white px-4 py-10">
      <div className="max-w-6xl mx-auto flex flex-col items-center gap-8">
        <header className="text-center space-y-2">
          <Link
            href="/"
            className="text-xs text-white/45 hover:text-white/80 transition-colors"
          >
            ← 홈으로
          </Link>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            수급 분석 리포트
          </h1>
          <p className="text-white/55 text-sm">
            Run #{id} · {row[0].stock.name}{" "}
            <span className="font-mono text-white/70">( {row[0].stock.code} )</span>
          </p>
        </header>

        <AnalysisDashboard
          stockLabel={`${row[0].stock.name} ( ${row[0].stock.code} )`}
          demoNote={demoNote}
          kisReloadError={kisReloadError}
          kisDataLooksEmpty={kisDataLooksEmpty}
          gpt={{ score: gptRow.riskScore, opinion: gptRow.opinion }}
          gemini={{ score: gemRow.riskScore, opinion: gemRow.opinion }}
          chartData={chartRows}
        />
      </div>
    </div>
  );
}
