const tokenState: {
  token: string | null;
  expiresAtMs: number;
} = {
  token: null,
  expiresAtMs: 0,
};

function getKisBaseUrl(): string {
  return (
    process.env.KIS_URL?.replace(/\/$/, "") ??
    "https://openapi.koreainvestment.com:9443"
  );
}

function parseKisExpiryMs(expired: string | undefined): number {
  if (!expired) {
    return Date.now() + 23 * 60 * 60 * 1000;
  }
  const normalized = expired.trim().replace(/\./g, "-");
  const isoLike = normalized.includes("T")
    ? normalized
    : normalized.replace(" ", "T");
  const parsed = Date.parse(isoLike);
  if (Number.isNaN(parsed)) {
    return Date.now() + 23 * 60 * 60 * 1000;
  }
  return parsed;
}

type TokenResponse = {
  access_token?: string;
  access_token_token_expired?: string;
  msg_cd?: string;
  msg1?: string;
};

function kisHintForStatus(status: number, baseUrl: string): string {
  if (status === 403) {
    const isVts = baseUrl.includes("openapivts") || baseUrl.includes("29443");
    const isProd = baseUrl.includes("openapi.koreainvestment.com") && baseUrl.includes("9443");
    return [
      "",
      "403은 대부분 환경 불일치입니다.",
      isProd
        ? "지금 URL은 실전(9443)입니다. 모의투자용 앱키라면 KIS_URL을 https://openapivts.koreainvestment.com:29443 로 맞추세요."
        : isVts
          ? "지금 URL은 모의(29443)입니다. 실전 앱키라면 KIS_URL을 https://openapi.koreainvestment.com:9443 로 맞추세요."
          : "KIS_URL이 실전(9443)과 모의(29443) 중 어디에 맞는지, 발급받은 앱키 종류와 일치하는지 확인하세요.",
      "앱키·시크릿 앞뒤 공백·따옴표 오타도 확인하고, 저장 후 개발 서버를 재시작하세요.",
    ].join("\n");
  }
  return "";
}

/**
 * KIS OAuth2 `tokenP` 발급 + 메모리 캐시(만료 1분 전까지 재사용).
 */
export async function getKisAccessToken(): Promise<string> {
  const appkey = process.env.KIS_API_KEY?.trim();
  const appsecret = process.env.KIS_API_SECRET?.trim();
  if (!appkey || !appsecret) {
    throw new Error("KIS_API_KEY and KIS_API_SECRET must be set in .env.local.");
  }

  const now = Date.now();
  if (tokenState.token && tokenState.expiresAtMs > now + 60_000) {
    return tokenState.token;
  }

  const base = getKisBaseUrl();
  const url = `${base}/oauth2/tokenP`;
  const ua =
    process.env.KIS_USER_AGENT?.trim() ||
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      "user-agent": ua,
    },
    body: JSON.stringify({
      grant_type: "client_credentials",
      appkey,
      appsecret,
    }),
    cache: "no-store",
  });

  const rawText = await res.text();
  let json: TokenResponse = {};
  try {
    json = rawText ? (JSON.parse(rawText) as TokenResponse) : {};
  } catch {
    throw new Error(
      `KIS token 발급 실패: HTTP ${res.status} ${res.statusText}\n응답(일부): ${rawText.slice(0, 240)}${kisHintForStatus(res.status, base)}`,
    );
  }

  if (!res.ok || !json.access_token) {
    const detail =
      json.msg1 ??
      json.msg_cd ??
      (rawText ? rawText.slice(0, 200) : res.statusText);
    const hint = kisHintForStatus(res.status, base);
    throw new Error(`KIS token 발급 실패: ${detail}${hint ? `\n${hint}` : ""}`);
  }

  tokenState.token = json.access_token;
  tokenState.expiresAtMs = parseKisExpiryMs(json.access_token_token_expired);

  return tokenState.token;
}

export function getKisBaseUrlForClient(): string {
  return getKisBaseUrl();
}
