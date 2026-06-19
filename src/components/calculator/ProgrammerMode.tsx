import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

type Base = "DEC" | "HEX" | "OCT" | "BIN";
const BASES: Base[] = ["HEX", "DEC", "OCT", "BIN"];
const RADIX: Record<Base, number> = { HEX: 16, DEC: 10, OCT: 8, BIN: 2 };

function toBase(n: bigint, b: Base) {
  if (n < 0n) {
    // two's complement 64-bit for display
    const mask = (1n << 64n) - 1n;
    n = ((n % (1n << 64n)) + (1n << 64n)) & mask;
  }
  return n.toString(RADIX[b]).toUpperCase();
}

const HEX_KEYS = ["A", "B", "C", "D", "E", "F"];
const OPS = [
  { l: "AND", v: "&" },
  { l: "OR", v: "|" },
  { l: "XOR", v: "^" },
  { l: "NOT", v: "~" },
  { l: "<<", v: "<<" },
  { l: ">>", v: ">>" },
];

function evalProgrammer(expr: string): bigint {
  // Allow 0x 0o 0b literals + ops & | ^ ~ << >> + - * / %
  if (!/^[\sxob0-9A-Fa-f+\-*/%&|^~()<>]*$/.test(expr)) throw new Error("invalid");
  // eslint-disable-next-line no-new-func
  const fn = new Function(`return BigInt.asIntN(64, (${expr || "0"}))`);
  return fn();
}

export function ProgrammerMode() {
  const [expr, setExpr] = useState("0");
  const [base, setBase] = useState<Base>("DEC");

  const value = useMemo(() => {
    try { return evalProgrammer(expr); } catch { return null; }
  }, [expr]);

  const insert = (s: string) => setExpr((e) => (e === "0" && /[0-9A-F]/.test(s) ? s : e + s));
  const clear = () => setExpr("0");
  const back = () => setExpr((e) => (e.length <= 1 ? "0" : e.slice(0, -1)));

  const disableForBase = (k: string) => {
    if (base === "DEC") return HEX_KEYS.includes(k);
    if (base === "OCT") return HEX_KEYS.includes(k) || k === "8" || k === "9";
    if (base === "BIN") return HEX_KEYS.includes(k) || !"01".includes(k);
    return false;
  };

  const bits = value !== null ? toBase(value, "BIN").padStart(64, "0") : "0".repeat(64);

  const toggleBit = (i: number) => {
    if (value === null) return;
    const mask = 1n << BigInt(63 - i);
    const next = value ^ mask;
    setExpr(next.toString());
  };

  return (
    <div>
      {/* Base displays */}
      <div className="rounded-2xl bg-display text-display-foreground p-5 mb-4 border border-border/40 space-y-1.5">
        {BASES.map((b) => (
          <button
            key={b}
            onClick={() => setBase(b)}
            className={cn(
              "w-full flex items-baseline gap-3 text-left rounded-lg px-2 py-1 transition",
              base === b ? "bg-primary/10" : "hover:bg-secondary/30",
            )}
          >
            <span className={cn("text-xs font-mono w-10 tracking-wider", base === b ? "text-primary" : "text-muted-foreground")}>{b}</span>
            <span className="font-mono text-lg md:text-xl break-all flex-1">
              {value !== null ? toBase(value, b) : <span className="text-destructive">err</span>}
            </span>
          </button>
        ))}
      </div>

      {/* Bit grid (32 lower bits) */}
      <div className="rounded-2xl bg-display/60 p-3 mb-4 border border-border/40">
        <div className="text-xs font-mono text-muted-foreground mb-2 flex justify-between">
          <span>BITS 31 → 0</span>
          <span>tap to toggle</span>
        </div>
        <div className="grid grid-cols-16 gap-1 font-mono text-xs" style={{ gridTemplateColumns: "repeat(16, minmax(0, 1fr))" }}>
          {bits.slice(32).split("").map((bit, i) => (
            <button
              key={i}
              onClick={() => toggleBit(i + 32)}
              className={cn(
                "aspect-square rounded transition",
                bit === "1" ? "bg-primary text-primary-foreground" : "bg-secondary/40 text-muted-foreground hover:bg-secondary",
              )}
            >
              {bit}
            </button>
          ))}
        </div>
      </div>

      {/* Expression */}
      <div className="rounded-xl bg-secondary/40 px-3 py-2 mb-3 font-mono text-sm text-muted-foreground break-all min-h-9">
        {expr}
      </div>

      {/* Ops */}
      <div className="grid grid-cols-6 gap-2 mb-2">
        {OPS.map((o) => (
          <button
            key={o.l}
            onClick={() => insert(` ${o.v} `)}
            className="h-10 rounded-lg bg-key-op text-key-op-foreground font-mono text-sm hover:brightness-110 active:scale-95 transition"
          >
            {o.l}
          </button>
        ))}
      </div>

      {/* Hex pad + digits */}
      <div className="grid grid-cols-7 gap-2">
        {[...HEX_KEYS, "(", ")"].map((k) => (
          <button
            key={k}
            disabled={disableForBase(k)}
            onClick={() => insert(k)}
            className="h-12 rounded-xl bg-secondary text-secondary-foreground font-display text-lg disabled:opacity-20 hover:brightness-125 active:scale-95 transition"
          >
            {k}
          </button>
        ))}
        <button onClick={clear} className="h-12 rounded-xl bg-accent text-accent-foreground font-display">AC</button>
        <button onClick={back} className="h-12 rounded-xl bg-secondary text-secondary-foreground font-display">⌫</button>
        {["7","8","9","/","4","5","6","*","1","2","3","-","0",".",""].map((k, i) => (
          k === "" ? <span key={i} /> :
          <button
            key={i}
            disabled={disableForBase(k)}
            onClick={() => insert(k)}
            className={cn(
              "h-12 rounded-xl font-display text-lg disabled:opacity-20 hover:brightness-125 active:scale-95 transition",
              "+-*/".includes(k) ? "bg-key-op text-key-op-foreground" : "bg-key text-key-foreground",
            )}
          >
            {k}
          </button>
        ))}
        <button onClick={() => insert("+")} className="h-12 rounded-xl bg-key-op text-key-op-foreground font-display">+</button>
      </div>
    </div>
  );
}