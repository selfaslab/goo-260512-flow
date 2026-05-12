import {
  pgTable,
  serial,
  varchar,
  integer,
  timestamp,
  decimal,
  text,
  bigint,
} from "drizzle-orm/pg-core";

/** 종목 마스터 */
export const stocks = pgTable("stocks", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 10 }).unique().notNull(),
  name: varchar("name", { length: 100 }).notNull(),
});

/** 일일 수급 및 공매도 신호 */
export const marketSignals = pgTable("market_signals", {
  id: serial("id").primaryKey(),
  stockId: integer("stock_id").references(() => stocks.id),
  date: timestamp("date").defaultNow().notNull(),
  price: bigint("price", { mode: "bigint" }),
  shortRatio: decimal("short_ratio", { precision: 5, scale: 2 }),
  foreignNetBuy: bigint("foreign_net_buy", { mode: "bigint" }),
  instNetBuy: bigint("inst_net_buy", { mode: "bigint" }),
  /** 분석 시 API 키 미설정 등으로 데모 분석이 수행된 경우 안내 문구 */
  analysisDemoNote: text("analysis_demo_note"),
});

/** AI 에이전트 교차 분석 결과 */
export const aiReports = pgTable("ai_reports", {
  id: serial("id").primaryKey(),
  signalId: integer("signal_id").references(() => marketSignals.id),
  modelName: varchar("model_name", { length: 48 }),
  riskScore: integer("risk_score").notNull(),
  opinion: text("opinion").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});
