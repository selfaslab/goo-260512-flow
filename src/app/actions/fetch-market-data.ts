"use server";

import { fetchKisMarketSnapshot } from "@/lib/kis/market";

export type MarketDataPayload = Awaited<
  ReturnType<typeof fetchKisMarketSnapshot>
>;

export type FetchMarketDataResult =
  | { ok: true; data: MarketDataPayload }
  | { ok: false; error: string };

/**
 * 종목코드로 KIS에서 공매도 비중·외인/기관 순매수 스냅샷을 조회합니다.
 * (OAuth `tokenP` 발급은 `getKisAccessToken`에서 캐시됩니다.)
 */
export async function fetchMarketData(
  stockCode: string,
): Promise<FetchMarketDataResult> {
  const trimmed = stockCode.trim();
  if (!trimmed) {
    return { ok: false, error: "종목코드를 입력하세요." };
  }

  try {
    const data = await fetchKisMarketSnapshot(trimmed);
    return { ok: true, data };
  } catch (e) {
    const message = e instanceof Error ? e.message : "알 수 없는 오류입니다.";
    return { ok: false, error: message };
  }
}
