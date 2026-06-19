import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { evaluate, format as mformat } from "mathjs";
import { Sparkles, Loader2, History, BookOpen, ArrowRight, Calculator, Binary, LineChart } from "lucide-react";
import { aiSolve, aiExplain } from "@/lib/calc.functions";
import { cn } from "@/lib/utils";
import { ProgrammerMode } from "@/components/calculator/ProgrammerMode";
import { GraphingMode } from "@/components/calculator/GraphingMode";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lumen — The Thinking Calculator" },
      { name: "description", content: "An all-in-one calculator with AI: solve word problems, explain steps, and crunch scientific expressions." },
      { property: "og:title", content: "Lumen — The Thinking Calculator" },
      { property: "og:description", content: "Solve word problems and equations in plain English. Powered by AI." },
    ],
  }),
  component: Index,
});

type HistoryItem = { expression: string; result: string; ts: number };

const SCI_KEYS = [
  ["sin(", "cos(", "tan(", "log(", "ln("],
  ["√(", "π", "e", "^", "!"],
  ["(", ")", "%", ",", "÷"],
];

const MAIN_KEYS: Array<{ label: string; type?: "op" | "fn" | "eq" | "ac"; insert?: string }> = [
  { label: "AC", type: "ac" },
  { label: "⌫", type: "fn" },
  { label: "%", type: "op", insert: "%" },
  { label: "÷", type: "op", insert: "/" },
  { label: "7" }, { label: "8" }, { label: "9" },
  { label: "×", type: "op", insert: "*" },
  { label: "4" }, { label: "5" }, { label: "6" },
  { label: "−", type: "op", insert: "-" },
  { label: "1" }, { label: "2" }, { label: "3" },
  { label: "+", type: "op", insert: "+" },
  { label: "0" }, { label: "." }, { label: "( )", insert: "()" },
  { label: "=", type: "eq" },
];

function normalizeForMathjs(expr: string) {
  return expr
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, "pi")
    .replace(/√/g, "sqrt")
    .replace(/\^/g, "^");
}

function safeEval(expr: string): string {
  if (!expr.trim()) return "";
  const v = evaluate(normalizeForMathjs(expr));
  if (typeof v === "number") return mformat(v, { precision: 12 });
  return String(v);
}

function Index() {
  const [expr, setExpr] = useState("");
  const [preview, setPreview] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showSci, setShowSci] = useState(false);
  const [mode, setMode] = useState<"calc" | "prog" | "graph">("calc");
  const [aiQuery, setAiQuery] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{ expression: string; formatted: string; explanation: string } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [stepsLoading, setStepsLoading] = useState(false);
  const [steps, setSteps] = useState<string | null>(null);

  const solveFn = useServerFn(aiSolve);
  const explainFn = useServerFn(aiExplain);

  useEffect(() => {
    try { setPreview(safeEval(expr)); } catch { setPreview(""); }
  }, [expr]);

  const insert = (s: string) => {
    if (s === "()") {
      // smart parens
      const opens = (expr.match(/\(/g) || []).length;
      const closes = (expr.match(/\)/g) || []).length;
      setExpr(expr + (opens > closes ? ")" : "("));
      return;
    }
    setExpr((e) => e + s);
  };

  const onKey = (k: typeof MAIN_KEYS[number]) => {
    if (k.type === "ac") { setExpr(""); setPreview(""); setSteps(null); return; }
    if (k.label === "⌫") { setExpr((e) => e.slice(0, -1)); return; }
    if (k.type === "eq") {
      try {
        const r = safeEval(expr);
        if (r) {
          setHistory((h) => [{ expression: expr, result: r, ts: Date.now() }, ...h].slice(0, 20));
          setExpr(r);
        }
      } catch { setPreview("error"); }
      return;
    }
    insert(k.insert ?? k.label);
  };

  const runAi = async () => {
    if (!aiQuery.trim() || aiLoading) return;
    setAiLoading(true); setAiError(null); setAiResult(null);
    try {
      const out = await solveFn({ data: { query: aiQuery } });
      setAiResult(out);
    } catch (e: any) {
      setAiError(e?.message || "Something went wrong");
    } finally { setAiLoading(false); }
  };

  const explainCurrent = async () => {
    if (!expr.trim() || stepsLoading) return;
    setStepsLoading(true); setSteps(null);
    try {
      const result = (() => { try { return safeEval(expr); } catch { return "?"; } })();
      const out = await explainFn({ data: { expression: expr, result } });
      setSteps(out.explanation);
    } catch (e: any) {
      setSteps(`Couldn't explain: ${e?.message ?? "unknown error"}`);
    } finally { setStepsLoading(false); }
  };

  const useAiExpression = () => {
    if (!aiResult) return;
    setExpr(aiResult.expression);
  };

  // keyboard
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Enter") { e.preventDefault(); onKey({ label: "=", type: "eq" }); return; }
      if (e.key === "Backspace") { setExpr((x) => x.slice(0, -1)); return; }
      if (e.key === "Escape") { setExpr(""); return; }
      if (/^[0-9+\-*/.()%^]$/.test(e.key)) setExpr((x) => x + e.key);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [expr]);

  return (
    <main className="min-h-screen px-4 py-8 md:py-14 max-w-6xl mx-auto">
      <header className="flex items-end justify-between mb-8 md:mb-12">
        <div>
          <h1 className="font-display text-4xl md:text-6xl tracking-tight text-foreground">
            Lumen<span className="text-primary">.</span>
          </h1>
          <p className="text-sm md:text-base text-muted-foreground mt-1 italic font-display">
            The thinking calculator.
          </p>
        </div>
        <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground font-mono">
          <span className="size-1.5 rounded-full bg-primary animate-pulse" /> AI ready
        </div>
      </header>

      <div className="grid lg:grid-cols-5 gap-6">
        <section className="lg:col-span-3 rounded-3xl bg-card border border-border/60 p-5 md:p-6 shadow-2xl shadow-black/40">
          {/* Mode tabs */}
          <div className="flex gap-1 mb-5 p-1 rounded-xl bg-secondary/40 w-fit">
            {[
              { id: "calc", l: "Calculator", icon: Calculator },
              { id: "prog", l: "Programmer", icon: Binary },
              { id: "graph", l: "Graphing", icon: LineChart },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setMode(t.id as typeof mode)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 transition",
                    mode === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" /> {t.l}
                </button>
              );
            })}
          </div>

          {mode === "prog" && <ProgrammerMode />}
          {mode === "graph" && <GraphingMode />}
          {mode === "calc" && <>
          {/* Display */}
          <div className="rounded-2xl bg-display text-display-foreground p-5 md:p-6 mb-5 border border-border/40">
            <div className="min-h-7 text-right font-mono text-sm text-muted-foreground break-all">
              {expr || <span className="opacity-40">0</span>}
            </div>
            <div className="text-right font-display text-4xl md:text-6xl mt-2 break-all tabular-nums">
              {preview || <span className="opacity-30">=</span>}
            </div>
          </div>

          {/* Toolbar */}
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setShowSci((s) => !s)}
              className="text-xs font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground transition"
            >
              {showSci ? "− Basic" : "+ Scientific"}
            </button>
            <button
              onClick={explainCurrent}
              disabled={!expr || stepsLoading}
              className="text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 text-primary hover:text-primary/80 disabled:opacity-30 transition"
            >
              {stepsLoading ? <Loader2 className="size-3 animate-spin" /> : <BookOpen className="size-3" />}
              Explain steps
            </button>
          </div>

          {showSci && (
            <div className="grid grid-cols-5 gap-2 mb-2">
              {SCI_KEYS.flat().map((k) => (
                <button
                  key={k}
                  onClick={() => insert(k.replace("√(", "sqrt(").replace("π", "pi"))}
                  className="h-11 rounded-xl bg-secondary/60 hover:bg-secondary text-secondary-foreground text-sm font-mono transition active:scale-95"
                >
                  {k}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-4 gap-2 md:gap-3">
            {MAIN_KEYS.map((k, i) => (
              <button
                key={i}
                onClick={() => onKey(k)}
                className={cn(
                  "h-14 md:h-16 rounded-2xl font-display text-2xl transition active:scale-95",
                  k.type === "eq" && "bg-primary text-primary-foreground hover:brightness-110 shadow-lg shadow-primary/20",
                  k.type === "op" && "bg-key-op text-key-op-foreground hover:brightness-110",
                  k.type === "ac" && "bg-accent/80 text-accent-foreground hover:bg-accent",
                  k.type === "fn" && "bg-secondary text-secondary-foreground hover:brightness-110",
                  !k.type && "bg-key text-key-foreground hover:brightness-125",
                )}
              >
                {k.label}
              </button>
            ))}
          </div>

          {steps && (
            <div className="mt-5 rounded-2xl border border-primary/30 bg-primary/5 p-4">
              <div className="text-xs uppercase tracking-wider text-primary font-mono mb-2 flex items-center gap-2">
                <BookOpen className="size-3" /> Step-by-step
              </div>
              <div className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed">{steps}</div>
            </div>
          )}
          </>}
        </section>

        {/* AI + History */}
        <aside className="lg:col-span-2 space-y-6">
          <div className="rounded-3xl bg-card border border-border/60 p-5 md:p-6">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="size-4 text-primary" />
              <h2 className="font-display text-xl">Ask in plain English</h2>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              "15% tip on $47.50 split 3 ways" · "compound 5k at 7% for 10y" · "convert 60 mph to m/s"
            </p>
            <div className="relative">
              <textarea
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); runAi(); } }}
                placeholder="Ask anything math…"
                rows={2}
                className="w-full resize-none rounded-2xl bg-display/60 border border-border/60 px-4 py-3 pr-12 text-sm font-sans placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/60"
              />
              <button
                onClick={runAi}
                disabled={aiLoading || !aiQuery.trim()}
                className="absolute right-2 bottom-2 size-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-30 hover:brightness-110 transition"
              >
                {aiLoading ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
              </button>
            </div>

            {aiError && (
              <div className="mt-3 text-sm text-destructive bg-destructive/10 rounded-xl p-3 border border-destructive/30">
                {aiError}
              </div>
            )}

            {aiResult && (
              <div className="mt-4 space-y-3">
                <div className="rounded-2xl bg-display p-4 border border-border/40">
                  <div className="text-xs text-muted-foreground font-mono mb-1">ANSWER</div>
                  <div className="font-display text-3xl text-primary break-all">{aiResult.formatted}</div>
                  <div className="text-xs font-mono text-muted-foreground mt-2 break-all">= {aiResult.expression}</div>
                </div>
                <p className="text-sm text-foreground/80 leading-relaxed">{aiResult.explanation}</p>
                <button
                  onClick={useAiExpression}
                  className="text-xs font-mono uppercase tracking-wider text-primary hover:text-primary/80"
                >
                  → Load into calculator
                </button>
              </div>
            )}
          </div>

          <div className="rounded-3xl bg-card border border-border/60 p-5 md:p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <History className="size-4 text-muted-foreground" />
                <h2 className="font-display text-xl">History</h2>
              </div>
              {history.length > 0 && (
                <button onClick={() => setHistory([])} className="text-xs text-muted-foreground hover:text-foreground font-mono">
                  clear
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground italic">Nothing yet. Calculations will appear here.</p>
            ) : (
              <ul className="space-y-2 max-h-80 overflow-auto pr-1">
                {history.map((h, i) => (
                  <li
                    key={i}
                    onClick={() => setExpr(h.expression)}
                    className="group cursor-pointer rounded-xl px-3 py-2 hover:bg-secondary/60 transition"
                  >
                    <div className="font-mono text-xs text-muted-foreground truncate">{h.expression}</div>
                    <div className="font-display text-lg text-foreground">{h.result}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      <footer className="mt-10 text-center text-xs text-muted-foreground/70 font-mono">
        Type with your keyboard · Enter to evaluate · Esc to clear
      </footer>
    </main>
  );
}
