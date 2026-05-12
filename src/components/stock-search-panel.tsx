"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { startQuantRun } from "@/app/actions/start-run";

export function StockSearchPanel() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ambig, setAmbig] = useState<{
    message: string;
    matches: { code: string; name: string }[];
  } | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAmbig(null);
    startTransition(async () => {
      const res = await startQuantRun(query);
      if (res.ok === true) {
        router.push(`/runs/${res.runId}`);
        return;
      }
      if (res.ok === "ambiguous") {
        setAmbig({ message: res.message, matches: res.matches });
        return;
      }
      setError(res.error);
    });
  }

  return (
    <section className="w-full max-w-2xl rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur p-6 text-left shadow-xl">
      <h2 className="text-sm font-semibold text-white/90 mb-1">종목 검색</h2>
      <p className="text-xs text-white/50 mb-4">
        6자리 코드 또는 한글 종목명(부분 일치)으로 검색합니다. DB에 종목이 없으면
        내장 폴백 목록으로 해석됩니다.
      </p>
      <form onSubmit={onSubmit} className="flex flex-wrap gap-3 items-end">
        <label className="flex flex-col gap-1 text-xs text-white/60 min-w-[200px] flex-1">
          종목코드  종목명
          <input
            className="border rounded-lg px-3 py-2.5 text-sm bg-slate-950/80 border-white/15 text-white placeholder:text-white/30"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="예: 005930, 삼성전자"
            autoComplete="off"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="h-10 px-5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-medium disabled:opacity-50 shadow-md"
        >
          {pending ? "분석 중…" : "수급 분석 대시보드"}
        </button>
      </form>
      {ambig ? (
        <div className="mt-4 space-y-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3">
          <p className="text-xs text-amber-100">{ambig.message}</p>
          <div className="flex flex-wrap gap-2">
            {ambig.matches.map((m) => (
              <button
                key={m.code}
                type="button"
                className="rounded-md border border-white/20 bg-slate-900/80 px-3 py-1.5 text-xs text-white hover:border-amber-400/60 hover:bg-slate-800 transition-colors"
                onClick={() => {
                  setQuery(m.code);
                  setAmbig(null);
                }}
              >
                {m.name}{" "}
                <span className="font-mono text-white/70">( {m.code} )</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {error ? (
        <pre className="mt-4 text-xs text-rose-200 whitespace-pre-wrap rounded-lg bg-rose-950/40 border border-rose-500/30 p-3">
          {error}
        </pre>
      ) : null}
    </section>
  );
}
