import { useMemo, useState } from "react";
import { evaluate } from "mathjs";
import { LineChart, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Fn = { id: string; expr: string; color: string };
const COLORS = ["oklch(0.82 0.16 75)", "oklch(0.7 0.18 30)", "oklch(0.75 0.15 180)", "oklch(0.7 0.18 320)"];

export function GraphingMode() {
  const [fns, setFns] = useState<Fn[]>([{ id: "1", expr: "sin(x)", color: COLORS[0] }]);
  const [xMin, setXMin] = useState(-10);
  const [xMax, setXMax] = useState(10);
  const [yMin, setYMin] = useState(-5);
  const [yMax, setYMax] = useState(5);

  const W = 600, H = 400, PAD = 30;

  const toX = (x: number) => PAD + ((x - xMin) / (xMax - xMin)) * (W - PAD * 2);
  const toY = (y: number) => H - PAD - ((y - yMin) / (yMax - yMin)) * (H - PAD * 2);

  const paths = useMemo(() => {
    return fns.map((f) => {
      const pts: string[] = [];
      const N = 400;
      let started = false;
      try {
        const compiled = (window as any).Worker ? null : null; // placeholder
        for (let i = 0; i <= N; i++) {
          const x = xMin + (i / N) * (xMax - xMin);
          let y: number;
          try { y = evaluate(f.expr, { x }); } catch { y = NaN; }
          if (!isFinite(y) || y < yMin - 1000 || y > yMax + 1000) { started = false; continue; }
          const sx = toX(x), sy = toY(y);
          pts.push((started ? "L" : "M") + sx.toFixed(2) + "," + sy.toFixed(2));
          started = true;
        }
      } catch {}
      return { ...f, d: pts.join(" "), valid: pts.length > 0 };
    });
  }, [fns, xMin, xMax, yMin, yMax]);

  const addFn = () => setFns((f) => [...f, { id: String(Date.now()), expr: "", color: COLORS[f.length % COLORS.length] }]);
  const updateFn = (id: string, expr: string) => setFns((f) => f.map((x) => (x.id === id ? { ...x, expr } : x)));
  const removeFn = (id: string) => setFns((f) => f.filter((x) => x.id !== id));

  // gridlines
  const xTicks = [], yTicks = [];
  for (let i = Math.ceil(xMin); i <= xMax; i++) xTicks.push(i);
  for (let i = Math.ceil(yMin); i <= yMax; i++) yTicks.push(i);

  return (
    <div>
      <div className="rounded-2xl bg-display border border-border/40 p-3 mb-4 overflow-hidden">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
          {/* grid */}
          {xTicks.map((t) => (
            <line key={`vx${t}`} x1={toX(t)} x2={toX(t)} y1={PAD} y2={H - PAD} stroke="currentColor" className="text-muted-foreground/15" />
          ))}
          {yTicks.map((t) => (
            <line key={`vy${t}`} y1={toY(t)} y2={toY(t)} x1={PAD} x2={W - PAD} stroke="currentColor" className="text-muted-foreground/15" />
          ))}
          {/* axes */}
          {yMin <= 0 && yMax >= 0 && (
            <line x1={PAD} x2={W - PAD} y1={toY(0)} y2={toY(0)} stroke="currentColor" className="text-muted-foreground/60" />
          )}
          {xMin <= 0 && xMax >= 0 && (
            <line y1={PAD} y2={H - PAD} x1={toX(0)} x2={toX(0)} stroke="currentColor" className="text-muted-foreground/60" />
          )}
          {/* labels */}
          {xTicks.filter((t) => t !== 0 && t % Math.max(1, Math.round((xMax - xMin) / 10)) === 0).map((t) => (
            <text key={`tx${t}`} x={toX(t)} y={H - PAD + 14} textAnchor="middle" className="fill-muted-foreground text-[10px] font-mono">{t}</text>
          ))}
          {yTicks.filter((t) => t !== 0 && t % Math.max(1, Math.round((yMax - yMin) / 8)) === 0).map((t) => (
            <text key={`ty${t}`} x={PAD - 6} y={toY(t) + 3} textAnchor="end" className="fill-muted-foreground text-[10px] font-mono">{t}</text>
          ))}
          {/* functions */}
          {paths.map((p) => p.valid && (
            <path key={p.id} d={p.d} fill="none" stroke={p.color} strokeWidth={2} strokeLinejoin="round" />
          ))}
        </svg>
      </div>

      {/* Function editors */}
      <div className="space-y-2 mb-4">
        {fns.map((f) => (
          <div key={f.id} className="flex items-center gap-2 rounded-xl bg-secondary/40 pr-2">
            <div className="size-3 rounded-full ml-3" style={{ backgroundColor: f.color }} />
            <span className="font-mono text-sm text-muted-foreground">y =</span>
            <input
              value={f.expr}
              onChange={(e) => updateFn(f.id, e.target.value)}
              placeholder="e.g. sin(x) * x"
              className="flex-1 bg-transparent py-2.5 font-mono text-sm focus:outline-none placeholder:text-muted-foreground/50"
            />
            <button onClick={() => removeFn(f.id)} className="text-muted-foreground hover:text-destructive p-1">
              <X className="size-4" />
            </button>
          </div>
        ))}
        <button onClick={addFn} className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-primary hover:text-primary/80">
          <Plus className="size-3" /> Add function
        </button>
      </div>

      {/* Range */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { l: "x min", v: xMin, set: setXMin },
          { l: "x max", v: xMax, set: setXMax },
          { l: "y min", v: yMin, set: setYMin },
          { l: "y max", v: yMax, set: setYMax },
        ].map((r) => (
          <label key={r.l} className="rounded-xl bg-secondary/40 px-3 py-2 block">
            <div className="text-[10px] font-mono uppercase text-muted-foreground">{r.l}</div>
            <input
              type="number"
              value={r.v}
              onChange={(e) => r.set(Number(e.target.value))}
              className="w-full bg-transparent font-mono text-sm focus:outline-none"
            />
          </label>
        ))}
      </div>

      <div className="mt-3 text-xs text-muted-foreground flex items-center gap-1.5">
        <LineChart className="size-3" />
        Use <code className="font-mono text-foreground">x</code> as the variable. Supports sin, cos, log, sqrt, ^, abs, etc.
      </div>
    </div>
  );
}