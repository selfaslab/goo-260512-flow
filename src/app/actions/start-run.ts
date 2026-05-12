"use server";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { marketSignals, stocks } from "@/db/schema";
import { fetchKisMarketSnapshot } from "@/lib/kis/market";
import { runMultiAgentAnalysis } from "./analyze";
import { resolveStock } from "./resolve-stock";
import { flattenDbError, isMissingRelationError, isNetworkHostError, isSslError } from "@/lib/db-errors";

export type StartQuantRunResult =
  | { ok: true; runId: number }
  | { ok: false; error: string }
  | {
      ok: "ambiguous";
      message: string;
      matches: { code: string; name: string }[];
    };

/**
 * 종목 해석 → KIS 수급 조회 → 시그널 저장 → GPT/Gemini 병렬 분석 → `ai_reports` 저장.
 */
export async function startQuantRun(query: string): Promise<StartQuantRunResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { ok: false, error: "종목코드 또는 종목명을 입력하세요." };
  }

  const resolved = await resolveStock(trimmed);
  if (resolved.ok === false) {
    return { ok: false, error: resolved.error };
  }
  if (resolved.ok === "ambiguous") {
    return {
      ok: "ambiguous",
      message: resolved.message,
      matches: resolved.matches,
    };
  }

  let db;
  try {
    db = getDb();
  } catch {
    return {
      ok: false,
      error:
        "DATABASE_URL이 없습니다. Neon 또는 Supabase Postgres 연결 문자열을 `.env.local`에 추가한 뒤 `npm run db:push`로 테이블을 만드세요.",
    };
  }

  let snap;
  try {
    snap = await fetchKisMarketSnapshot(resolved.code);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "KIS 수급 조회에 실패했습니다.";
    return { ok: false, error: msg };
  }

  try {
    const existing = await db
      .select()
      .from(stocks)
      .where(eq(stocks.code, resolved.code))
      .limit(1);

    let stockId: number;
    if (existing[0]) {
      stockId = existing[0].id;
      if (existing[0].name !== resolved.name) {
        await db
          .update(stocks)
          .set({ name: resolved.name })
          .where(eq(stocks.id, stockId));
      }
    } else {
      const [ins] = await db
        .insert(stocks)
        .values({ code: resolved.code, name: resolved.name })
        .returning({ id: stocks.id });
      stockId = ins.id;
    }

    const [sig] = await db
      .insert(marketSignals)
      .values({
        stockId,
        shortRatio:
          snap.shortRatioPercent != null
            ? snap.shortRatioPercent.toFixed(2)
            : null,
        foreignNetBuy: snap.foreignNetBuy ? BigInt(snap.foreignNetBuy) : null,
        instNetBuy: snap.instNetBuy ? BigInt(snap.instNetBuy) : null,
      })
      .returning({ id: marketSignals.id });

    const analysis = await runMultiAgentAnalysis(sig.id, snap, resolved.name);

    await db
      .update(marketSignals)
      .set({ analysisDemoNote: analysis.demoNote })
      .where(eq(marketSignals.id, sig.id));

    return { ok: true, runId: sig.id };
  } catch (e) {
    const flat = flattenDbError(e);
    if (isNetworkHostError(flat)) {
      return {
        ok: false,
        error:
          "DATABASE_URL의 DB 호스트를 찾을 수 없습니다(DNS 오류, 예: getaddrinfo ENOTFOUND). Supabase면 Project Settings → Database에서 URI 재복사, Windows에서 db.*가 안 되면 Connect의 Session pooler(IPv4, 5432) URI를 써 보세요. 계속 안 되면 Neon 등 다른 Postgres 호스트의 연결 문자열로 바꿀 수 있습니다. 비밀번호에 @ # 등이 있으면 URL 인코딩, VPN·회사망 차단도 확인하세요.",
      };
    }
    if (isMissingRelationError(flat)) {
      return {
        ok: false,
        error:
          "DB에 `stocks` 등 테이블이 없습니다. 프로젝트 폴더에서 `npm run db:push`를 실행한 뒤 개발 서버를 재시작하고, 필요하면 `npm run db:seed`로 종목 데이터를 넣은 다음 다시 시도하세요.",
      };
    }
    if (isSslError(flat)) {
      return {
        ok: false,
        error: `DB 연결(SSL) 오류: ${flat} — DATABASE_URL을 확인하고 개발 서버를 재시작해 보세요.`,
      };
    }
    return {
      ok: false,
      error: `DB 오류: ${flat}\n\n(참고) 테이블이 없으면 npm run db:push, 연결 문자열이면 Neon/Supabase 대시보드에서 URI를 다시 복사하세요.`,
    };
  }
}
