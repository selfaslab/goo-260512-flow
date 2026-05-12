import { kisGet } from "./client";

/** 공매도 일별추이 [국내주식] */
const TR_DAILY_SHORT_SALE = "FHPST04830000";
/** 종목별 외국인 매매추이 [국내주식] */
const TR_FRGNMEM_PCHS_TREND = "FHKST644400C0";

const DAILY_SHORT_PATH =
  "/uapi/domestic-stock/v1/quotations/daily-short-sale";
const FRGNMEM_PCHS_PATH =
  "/uapi/domestic-stock/v1/quotations/frgnmem-pchs-trend";

function kstYmd(d: Date): string {
  const kst = new Date(d.toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
  const y = kst.getFullYear();
  const m = String(kst.getMonth() + 1).padStart(2, "0");
  const day = String(kst.getDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

function addCalendarDaysYmd(ymd: string, deltaDays: number): string {
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(4, 6)) - 1;
  const d = Number(ymd.slice(6, 8));
  const shifted = new Date(Date.UTC(y, m, d + deltaDays));
  return kstYmd(shifted);
}

function normalizeStockCode(code: string): string {
  const digits = code.replace(/\D/g, "");
  return digits.padStart(6, "0").slice(-6);
}

function asRecordArray(v: unknown): Record<string, string>[] {
  if (Array.isArray(v)) {
    return v
      .filter((x): x is Record<string, unknown> => x !== null && typeof x === "object")
      .map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([k, val]) => [k, val == null ? "" : String(val)]),
        ),
      );
  }
  if (v !== null && typeof v === "object") {
    const row = v as Record<string, unknown>;
    return [
      Object.fromEntries(
        Object.entries(row).map(([k, val]) => [k, val == null ? "" : String(val)]),
      ),
    ];
  }
  return [];
}

function parseNumber(v: string | undefined): number | null {
  if (v == null || v === "") return null;
  const n = Number(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function parseBigIntString(v: string | undefined): string | null {
  if (v == null || v === "") return null;
  const cleaned = String(v).replace(/,/g, "").trim();
  if (!/^-?\d+$/.test(cleaned)) return null;
  return cleaned;
}

/** 공매도 비중(%) 후보 필드 탐색 */
function extractShortRatioPercent(row: Record<string, string>): number | null {
  const preferredKeys = [
    "shtsale_rati",
    "shtsale_rrwt",
    "shtsale_rt",
    "shtsale_ratio",
    "shrt_sale_rati",
  ];
  for (const k of preferredKeys) {
    const n = parseNumber(row[k]);
    if (n != null) return n;
  }
  for (const [k, v] of Object.entries(row)) {
    if (/sht.*(rati|rrwt|rt|ratio)/i.test(k)) {
      const n = parseNumber(v);
      if (n != null) return n;
    }
  }
  return null;
}

function extractDateKey(row: Record<string, string>): string {
  return (
    row.stck_bsop_date ||
    row.bas_dt ||
    row.stck_bsop_dt ||
    row.stck_bsop_date_1 ||
    ""
  );
}

function pickLatestRow(rows: Record<string, string>[]): Record<string, string> | null {
  if (rows.length === 0) return null;
  return [...rows].sort((a, b) => extractDateKey(b).localeCompare(extractDateKey(a)))[0] ??
    null;
}

/** 외인·기관 순매수 수량(문자열 정수, KIS 응답 키 우선순위) */
function extractNetBuyShares(
  row: Record<string, string>,
  kind: "foreign" | "inst",
): string | null {
  const keys =
    kind === "foreign"
      ? ["frgn_ntby_qty", "frgn_ntby_vol", "frgn_ntby_tr_pbmn"]
      : ["org_ntby_qty", "orgn_ntby_qty", "inst_ntby_qty", "inst_ntby_vol"];

  for (const k of keys) {
    const b = parseBigIntString(row[k]);
    if (b != null) return b;
  }

  for (const [k, v] of Object.entries(row)) {
    if (!/ntby/i.test(k)) continue;
    if (kind === "foreign" && !/^frgn/i.test(k)) continue;
    if (kind === "inst" && !/^(org|orgn|inst)/i.test(k)) continue;
    const b = parseBigIntString(v);
    if (b != null) return b;
  }

  return null;
}

export type FlowSeriesPoint = {
  date: string;
  label: string;
  foreign: number;
  inst: number;
};

function buildFlowSeries(rows: Record<string, string>[]): FlowSeriesPoint[] {
  if (rows.length === 0) return [];
  const sorted = [...rows].sort((a, b) =>
    extractDateKey(a).localeCompare(extractDateKey(b)),
  );
  const slice = sorted.slice(-14);
  return slice.map((row) => {
    const d = extractDateKey(row);
    const fr = extractNetBuyShares(row, "foreign");
    const ins = extractNetBuyShares(row, "inst");
    const label =
      d.length >= 8 ? `${d.slice(4, 6)}/${d.slice(6, 8)}` : d || "—";
    return {
      date: d,
      label,
      foreign: fr != null ? Number(fr) : 0,
      inst: ins != null ? Number(ins) : 0,
    };
  });
}

export type KisMarketSnapshot = {
  stockCode: string;
  tradeDateYmd: string | null;
  shortRatioPercent: number | null;
  /** 외국인 순매수 수량(문자열 정수, 주 단위로 가정) */
  foreignNetBuy: string | null;
  /** 기관 순매수 수량(문자열 정수) */
  instNetBuy: string | null;
  /** 외인·기관 일별 수급(차트용, 최근 구간) */
  flowSeries: FlowSeriesPoint[];
  /** 디버깅용 원본(필드명 확인용) */
  debug?: {
    shortRowKeys: string[];
    flowRowKeys: string[];
  };
};

export async function fetchKisMarketSnapshot(
  stockCode: string,
): Promise<KisMarketSnapshot> {
  const code = normalizeStockCode(stockCode);
  const end = kstYmd(new Date());
  const start = addCalendarDaysYmd(end, -40);

  const shortJson = await kisGet(DAILY_SHORT_PATH, TR_DAILY_SHORT_SALE, {
    FID_COND_MRKT_DIV_CODE: "J",
    FID_INPUT_ISCD: code,
    FID_INPUT_DATE_1: start,
    FID_INPUT_DATE_2: end,
  });

  const output2 = asRecordArray(shortJson.output2);
  const latestShort = pickLatestRow(output2);
  const shortRatioPercent = latestShort
    ? extractShortRatioPercent(latestShort)
    : null;
  const tradeDateYmd = latestShort ? extractDateKey(latestShort) || null : null;

  await new Promise((r) => setTimeout(r, 450));

  const flowJson = await kisGet(FRGNMEM_PCHS_PATH, TR_FRGNMEM_PCHS_TREND, {
    FID_COND_MRKT_DIV_CODE: "J",
    FID_INPUT_ISCD: code,
    FID_INPUT_ISCD_2: "99999",
  });

  const flowRows = asRecordArray(flowJson.output);
  const latestFlow = pickLatestRow(flowRows);
  const flowSeries = buildFlowSeries(flowRows);

  return {
    stockCode: code,
    tradeDateYmd: tradeDateYmd ?? (latestFlow ? extractDateKey(latestFlow) : null),
    shortRatioPercent,
    foreignNetBuy: latestFlow ? extractNetBuyShares(latestFlow, "foreign") : null,
    instNetBuy: latestFlow ? extractNetBuyShares(latestFlow, "inst") : null,
    flowSeries,
    debug:
      process.env.KIS_DEBUG_FIELDS === "1"
        ? {
            shortRowKeys: latestShort ? Object.keys(latestShort) : [],
            flowRowKeys: latestFlow ? Object.keys(latestFlow) : [],
          }
        : undefined,
  };
}
