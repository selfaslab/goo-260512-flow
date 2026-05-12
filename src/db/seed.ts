import { config } from "dotenv";
import { getDb } from "./index";
import { stocks } from "./schema";
import { FALLBACK_STOCKS } from "@/data/fallback-stocks";

config({ path: ".env.local" });

async function main() {
  const db = getDb();
  for (const row of FALLBACK_STOCKS) {
    await db
      .insert(stocks)
      .values({ code: row.code, name: row.name })
      .onConflictDoUpdate({
        target: stocks.code,
        set: { name: row.name },
      });
  }
  console.log(`Seeded ${FALLBACK_STOCKS.length} stocks.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
