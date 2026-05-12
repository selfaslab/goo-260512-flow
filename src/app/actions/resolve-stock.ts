"use server";

import { eq, ilike, or } from "drizzle-orm";
import { getDb } from "@/db";
import { stocks } from "@/db/schema";
import { FALLBACK_STOCKS } from "@/data/fallback-stocks";

function sanitizeLike(q: string): string {
  return q.replace(/[%_\\]/g, "").trim();
}

function normalizeCodeFromDigits(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 1 || digits.length > 6) return null;
  return digits.padStart(6, "0").slice(-6);
}

export type ResolveStockResult =
  | { ok: true; code: string; name: string; source: "db" | "fallback" }
  | {
      ok: "ambiguous";
      message: string;
      matches: { code: string; name: string }[];
    }
  | { ok: false; error: string };

/**
 * 종목코드(6자리) 또는 종목명(부분 일치, DB `ILIKE`)으로 종목을 해석합니다.
 * DB가 없거나 매칭 실패 시 내장 폴백 목록을 사용합니다.
 */
export async function resolveStock(query: string): Promise<ResolveStockResult> {
  const raw = query.trim();
  if (!raw) {
    return { ok: false, error: "종목코드 또는 종목명을 입력하세요." };
  }

  const looksLikeCode = /^\s*\d{1,6}\s*$/.test(raw);
  if (looksLikeCode) {
    const asCode = normalizeCodeFromDigits(raw);
    if (!asCode) {
      return { ok: false, error: "올바른 종목코드를 입력하세요." };
    }
    try {
      const db = getDb();
      const row = await db
        .select()
        .from(stocks)
        .where(eq(stocks.code, asCode))
        .limit(1);
      if (row[0]) {
        return {
          ok: true,
          code: row[0].code,
          name: row[0].name,
          source: "db",
        };
      }
    } catch {
      /* no DATABASE_URL */
    }
    const fb = FALLBACK_STOCKS.find((s) => s.code === asCode);
    if (fb) {
      return { ok: true, code: fb.code, name: fb.name, source: "fallback" };
    }
    return { ok: true, code: asCode, name: asCode, source: "fallback" };
  }

  const safe = sanitizeLike(raw);
  if (safe.length < 1) {
    return { ok: false, error: "검색어가 너무 짧습니다." };
  }

  try {
    const db = getDb();
    const pattern = `%${safe}%`;
    const rows = await db
      .select({ code: stocks.code, name: stocks.name })
      .from(stocks)
      .where(
        or(ilike(stocks.name, pattern), ilike(stocks.code, pattern)),
      )
      .limit(8);

    if (rows.length === 1) {
      return {
        ok: true,
        code: rows[0].code,
        name: rows[0].name,
        source: "db",
      };
    }
    if (rows.length > 1) {
      return {
        ok: "ambiguous",
        message:
          "여러 종목이 검색되었습니다. 아래 중 하나를 정확히 선택하거나 검색어를 좁혀 주세요.",
        matches: rows,
      };
    }
  } catch {
    /* DB 없음 → 폴백만 */
  }

  const hay = safe.toLowerCase();
  const fbHits = FALLBACK_STOCKS.filter(
    (s) =>
      s.name.includes(safe) ||
      s.name.toLowerCase().includes(hay) ||
      s.code.includes(safe),
  );

  if (fbHits.length === 1) {
    return {
      ok: true,
      code: fbHits[0].code,
      name: fbHits[0].name,
      source: "fallback",
    };
  }
  if (fbHits.length > 1) {
    return {
      ok: "ambiguous",
      message: "여러 종목이 폴백 목록에서 일치했습니다. 하나를 골라 주세요.",
      matches: fbHits.map((s) => ({ code: s.code, name: s.name })),
    };
  }

  return {
    ok: false,
    error:
      "일치하는 종목이 없습니다. DB에 `npm run db:seed`로 종목을 넣거나, 정확한 종목명·코드를 입력해 주세요.",
  };
}
