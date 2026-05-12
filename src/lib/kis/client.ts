import { getKisAccessToken, getKisBaseUrlForClient } from "./auth";

type KisJson = Record<string, unknown>;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function requireKisKeys() {
  const appkey = process.env.KIS_API_KEY?.trim();
  const appsecret = process.env.KIS_API_SECRET?.trim();
  if (!appkey || !appsecret) {
    throw new Error("KIS_API_KEY and KIS_API_SECRET must be set in .env.local.");
  }
  return { appkey, appsecret };
}

/**
 * KIS REST GET 호출 (접근토큰 자동 첨부).
 * 초당 제한 시 자동으로 잠시 대기 후 재시도합니다.
 * @see https://github.com/koreainvestment/open-trading-api
 */
export async function kisGet(
  path: string,
  trId: string,
  params: Record<string, string>,
): Promise<KisJson> {
  const maxAttempts = 5;
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0) {
      const backoffMs = 500 + attempt * 700;
      await sleep(backoffMs);
    }

    try {
      return await kisGetOnce(path, trId, params);
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      lastError = err;
      const msg = err.message;
      const rateLimited =
        msg.includes("초당") ||
        msg.includes("거래건수") ||
        msg.includes("EGW00201");
      if (rateLimited && attempt < maxAttempts - 1) {
        continue;
      }
      throw err;
    }
  }

  throw lastError ?? new Error("KIS API 호출 실패");
}

async function kisGetOnce(
  path: string,
  trId: string,
  params: Record<string, string>,
): Promise<KisJson> {
  const base = getKisBaseUrlForClient();
  const token = await getKisAccessToken();
  const { appkey, appsecret } = requireKisKeys();

  const url = new URL(path, `${base}/`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url, {
    method: "GET",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json; charset=utf-8",
      appkey,
      appsecret,
      tr_id: trId,
      custtype: "P",
    },
    cache: "no-store",
  });

  const json = (await res.json()) as KisJson;
  if (!res.ok) {
    const msg =
      (json.msg1 as string | undefined) ??
      (json.msg_cd as string | undefined) ??
      res.statusText;
    throw new Error(`KIS API 오류 (${trId}): ${msg}`);
  }

  const rtCd = json.rt_cd as string | undefined;
  if (rtCd && rtCd !== "0") {
    const msg =
      (json.msg1 as string | undefined) ??
      (json.msg_cd as string | undefined) ??
      "rt_cd != 0";
    throw new Error(`KIS API 비정상 응답 (${trId}): ${msg}`);
  }

  return json;
}
