"use server";

import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { getDb } from "@/db";
import { aiReports } from "@/db/schema";
import type { KisMarketSnapshot } from "@/lib/kis/market";

export type AgentResult = {
  modelLabel: string;
  score: number;
  opinion: string;
};

export type RunMultiAgentAnalysisResult = {
  gpt: AgentResult;
  gemini: AgentResult;
  demoMode: boolean;
  demoMessage: string | null;
  demoNote: string | null;
};

const GPT_LABEL = "GPT-4o 정량 분석";
const GEM_LABEL = "Gemini 1.5 Pro 패턴 분석";

function buildPrompt(snapshot: KisMarketSnapshot, stockName: string) {
  return [
    `종목: ${stockName} ( ${snapshot.stockCode} )`,
    `기준일(가능 시): ${snapshot.tradeDateYmd ?? "미상"}`,
    `공매도 비중(%): ${snapshot.shortRatioPercent ?? "미상"}`,
    `외국인 순매수(주): ${snapshot.foreignNetBuy ?? "미상"}`,
    `기관 순매수(주): ${snapshot.instNetBuy ?? "미상"}`,
    `최근 수급 일별 요약(JSON): ${JSON.stringify(snapshot.flowSeries.slice(-7))}`,
    "",
    "위 수급 데이터를 바탕으로 투자 리스크를 0~100으로 점수화하고, 한국어로 2~3문장 조언을 작성하세요.",
    '응답은 JSON 한 덩어리만 출력하세요: {"riskScore":숫자,"opinion":"한국어 텍스트"}',
  ].join("\n");
}

function parseRiskJson(text: string): { score: number; opinion: string } {
  try {
    const block = text.includes("{")
      ? text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)
      : text;
    const parsed = JSON.parse(block) as { riskScore?: unknown; opinion?: unknown };
    const score = Math.min(
      100,
      Math.max(0, Math.round(Number(parsed.riskScore ?? 50))),
    );
    const opinion =
      typeof parsed.opinion === "string" && parsed.opinion.trim().length > 0
        ? parsed.opinion.trim()
        : "모델 응답을 파싱하지 못했습니다.";
    return { score, opinion };
  } catch {
    return {
      score: 55,
      opinion: "모델 응답 형식이 올바르지 않아 요약을 생략했습니다.",
    };
  }
}

function demoGpt(): AgentResult {
  return {
    modelLabel: GPT_LABEL,
    score: 75,
    opinion:
      "GPT 데모: 외인 이탈 시그널이 보이나 공매도 비중은 과열 구간은 아닌 것으로 해석됩니다. 변동성에 대비한 포지션 사이징을 권장합니다.",
  };
}

function demoGemini(): AgentResult {
  return {
    modelLabel: GEM_LABEL,
    score: 60,
    opinion:
      "Gemini 데모: 기관 매집 패턴이 단기적으로 포착되며, 수급 개선 시 반등 시나리오를 열어둘 수 있습니다. 거래량 확인이 필요합니다.",
  };
}

export async function runMultiAgentAnalysis(
  signalId: number,
  snapshot: KisMarketSnapshot,
  stockName: string,
): Promise<RunMultiAgentAnalysisResult> {
  const missing: string[] = [];
  if (!process.env.OPENAI_API_KEY) missing.push("OpenAI");
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) missing.push("Google(Gemini)");

  const demoMessage =
    missing.length > 0
      ? `데모 모드: API 키가 설정되지 않아 샘플 데이터로 분석을 진행합니다. (미설정: ${missing.join(", ")})`
      : null;
  const demoMode = missing.length > 0;

  const prompt = buildPrompt(snapshot, stockName);

  const gptTask = async (): Promise<AgentResult> => {
    if (!process.env.OPENAI_API_KEY) {
      return demoGpt();
    }
    try {
      const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      const res = await client.chat.completions.create({
        model: "gpt-4o",
        temperature: 0.35,
        messages: [
          {
            role: "system",
            content:
              "당신은 한국 주식 시장 수급·공매도 데이터를 다루는 퀀트 리스크 애널리스트입니다. 지시된 JSON 형식만 출력하세요.",
          },
          { role: "user", content: prompt },
        ],
      });
      const text = res.choices[0]?.message?.content ?? "{}";
      const { score, opinion } = parseRiskJson(text);
      return { modelLabel: GPT_LABEL, score, opinion };
    } catch {
      return demoGpt();
    }
  };

  const geminiTask = async (): Promise<AgentResult> => {
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return demoGemini();
    }
    try {
      const gen = new GoogleGenerativeAI(
        process.env.GOOGLE_GENERATIVE_AI_API_KEY,
      );
      const model = gen.getGenerativeModel({
        model: process.env.GEMINI_MODEL ?? "gemini-1.5-flash",
        systemInstruction:
          "한국 주식 수급 분석가. 반드시 JSON 한 덩어리만 출력: {\"riskScore\":숫자,\"opinion\":\"한국어\"}",
      });
      const res = await model.generateContent(prompt);
      const text = res.response.text();
      const { score, opinion } = parseRiskJson(text);
      return { modelLabel: GEM_LABEL, score, opinion };
    } catch {
      return demoGemini();
    }
  };

  const [gpt, gemini] = await Promise.all([gptTask(), geminiTask()]);

  const db = getDb();
  await db.insert(aiReports).values([
    {
      signalId,
      modelName: "GPT-4o",
      riskScore: gpt.score,
      opinion: gpt.opinion,
    },
    {
      signalId,
      modelName: "Gemini 1.5 Pro",
      riskScore: gemini.score,
      opinion: gemini.opinion,
    },
  ]);

  return {
    gpt,
    gemini,
    demoMode,
    demoMessage,
    demoNote: demoMessage,
  };
}
