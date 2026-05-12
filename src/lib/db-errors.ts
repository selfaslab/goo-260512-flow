/**
 * Drizzle은 `DrizzleQueryError` 메시지에 SQL만 넣고, Postgres 원인은 `cause`에 둡니다.
 */
export function flattenDbError(err: unknown): string {
  const parts: string[] = [];
  let cur: unknown = err;
  for (let depth = 0; depth < 8 && cur != null; depth++) {
    if (cur instanceof Error) {
      parts.push(cur.message);
      const any = cur as Error & { code?: string };
      if (typeof any.code === "string") {
        parts.push(`code:${any.code}`);
      }
      cur = cur.cause;
    } else {
      parts.push(String(cur));
      break;
    }
  }
  return parts.join(" | ");
}

export function isMissingRelationError(flat: string): boolean {
  const s = flat.toLowerCase();
  return (
    s.includes("does not exist") ||
    s.includes("relation") ||
    s.includes("42p01") ||
    s.includes("undefined_table")
  );
}

export function isSslError(flat: string): boolean {
  const s = flat.toLowerCase();
  return (
    s.includes("certificate") ||
    s.includes("ssl") ||
    s.includes("tls") ||
    s.includes("self signed")
  );
}

/** 호스트명 DNS 실패·연결 거부 등 (테이블 없음과 구분) */
export function isNetworkHostError(flat: string): boolean {
  const s = flat.toLowerCase();
  return (
    s.includes("enotfound") ||
    s.includes("getaddrinfo") ||
    s.includes("econnrefused") ||
    s.includes("etimedout") ||
    s.includes("eai_again") ||
    s.includes("ehostunreach")
  );
}
