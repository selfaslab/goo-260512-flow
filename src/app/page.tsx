import { StockSearchPanel } from "@/components/stock-search-panel";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-16 gap-10 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white">
      <header className="text-center space-y-4 max-w-3xl">
        <p className="text-xs uppercase tracking-[0.35em] text-blue-400/90 font-medium">
          Quant flow · KIS · Multi-agent
        </p>
        <h1
          className="text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight leading-[1.05] bg-gradient-to-br from-white via-blue-100 to-indigo-300 bg-clip-text text-transparent"
          style={{ fontFamily: "var(--font-outfit), system-ui, sans-serif" }}
        >
          FlowGuard AI
        </h1>
        <p
          className="text-base sm:text-lg text-white/55 leading-relaxed"
          style={{ fontFamily: "var(--font-noto), system-ui, sans-serif" }}
        >
          공매도·외인·기관 수급을 한눈에 보고, AI가 리스크 관점을 나란히 제시합니다.
        </p>
      </header>
      <StockSearchPanel />
    </div>
  );
}
