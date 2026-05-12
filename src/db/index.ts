import { drizzle } from "drizzle-orm/postgres-js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DbInstance = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  flowguardSql?: ReturnType<typeof postgres>;
  flowguardDb?: DbInstance;
};

/** Supabase·Neon 등 호스티드 Postgres에서 SSL 누락 시 연결 실패하는 경우가 많아 보강 */
function isHostedPostgresRequiringSsl(url: string): boolean {
  return (
    url.includes("supabase.co") ||
    url.includes("pooler.supabase.com") ||
    url.includes(".neon.tech")
  );
}

function normalizeDatabaseUrl(url: string): string {
  if (isHostedPostgresRequiringSsl(url) && !/sslmode=/i.test(url)) {
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}sslmode=require`;
  }
  return url;
}

function postgresOptions(url: string): Parameters<typeof postgres>[1] {
  return {
    max: 10,
    prepare: false,
    ...(isHostedPostgresRequiringSsl(url)
      ? { ssl: "require" as const }
      : {}),
  };
}

/**
 * Postgres(Drizzle) 클라이언트 — Supabase·Neon 등 `DATABASE_URL` (서버 전용, 지연 초기화).
 */
export function getDb(): DbInstance {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error(
      "DATABASE_URL is not set. Add a Postgres connection string (e.g. Neon or Supabase) to .env.local.",
    );
  }
  const url = normalizeDatabaseUrl(raw.trim());
  if (!globalForDb.flowguardSql) {
    globalForDb.flowguardSql = postgres(url, postgresOptions(url));
    globalForDb.flowguardDb = drizzle(globalForDb.flowguardSql, { schema });
  }
  return globalForDb.flowguardDb!;
}
